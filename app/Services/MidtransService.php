<?php

namespace App\Services;

use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class MidtransService
{
    public function isConfigured(): bool
    {
        return $this->serverKey() !== '' && $this->clientKey() !== '';
    }

    public function isProduction(): bool
    {
        return (bool) config('services.midtrans.is_production', false);
    }

    public function clientKey(): string
    {
        return trim((string) (config('services.midtrans.client_key') ?: env('MIDTRANS_CLIENT_KEY', '')));
    }

    public function serverKey(): string
    {
        return trim((string) (config('services.midtrans.server_key') ?: env('MIDTRANS_SERVER_KEY', '')));
    }

    public function snapApiEndpoint(): string
    {
        $override = trim((string) config('services.midtrans.snap_url', ''));
        if ($override !== '') {
            return $override;
        }

        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    }

    public function coreApiBaseUrl(): string
    {
        $override = trim((string) config('services.midtrans.api_url', ''));
        if ($override !== '') {
            return rtrim($override, '/');
        }

        return $this->isProduction()
            ? 'https://api.midtrans.com/v2'
            : 'https://api.sandbox.midtrans.com/v2';
    }

    public function snapJsUrl(): string
    {
        $override = trim((string) config('services.midtrans.snap_js_url', ''));
        if ($override !== '') {
            return $override;
        }

        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/snap.js'
            : 'https://app.sandbox.midtrans.com/snap/snap.js';
    }

    /**
     * Create or reuse a Midtrans Snap token for a member class payment.
     *
     * @return array{snap_token:string, redirect_url:string, order_id:string, client_key:string, snap_js_url:string, is_production:bool}
     */
    public function createSnapTransaction(Payment $payment, bool $forceRefresh = false): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Kunci API Midtrans (MIDTRANS_CLIENT_KEY / MIDTRANS_SERVER_KEY) belum diatur di .env.');
        }

        $expiredOrFailed = in_array(
            (string) $payment->midtrans_transaction_status,
            ['expire', 'cancel', 'deny', 'failure'],
            true
        );

        if (! $forceRefresh && ! $expiredOrFailed && $payment->snap_token && $payment->midtrans_order_id) {
            return [
                'snap_token' => $payment->snap_token,
                'redirect_url' => (string) $payment->snap_redirect_url,
                'order_id' => $payment->midtrans_order_id,
                'client_key' => $this->clientKey(),
                'snap_js_url' => $this->snapJsUrl(),
                'is_production' => $this->isProduction(),
            ];
        }

        $payment->loadMissing(['enrollment.participant.user', 'enrollment.program']);
        $enrollment = $payment->enrollment;
        $participant = $enrollment?->participant;
        $user = $participant?->user;
        $program = $enrollment?->program;

        $amount = (int) $payment->amount;
        if ($amount <= 0) {
            throw new RuntimeException('Nominal tagihan pembayaran tidak valid untuk Midtrans.');
        }

        $baseInvoice = preg_replace('/[^A-Za-z0-9\-]/', '', (string) $payment->invoice) ?: ('SMT-' . $payment->id);
        $orderId = Str::limit($baseInvoice, 38, '') . '-' . Str::upper(Str::random(6));

        $payload = [
            'transaction_details' => [
                'order_id' => $orderId,
                'gross_amount' => $amount,
            ],
            'item_details' => [
                [
                    'id' => 'PROG-' . ($program?->id ?? $payment->id),
                    'price' => $amount,
                    'quantity' => 1,
                    'name' => Str::limit((string) ($program?->title ?? 'Biaya Kelas Siluet Model Tala'), 50, ''),
                ],
            ],
            'customer_details' => array_filter([
                'first_name' => $user?->name ?: 'Calon Member',
                'email' => $user?->email ?: null,
                'phone' => $participant?->phone ?: null,
            ]),
            'callbacks' => [
                'finish' => url('/pembayaran-member/' . $payment->payment_token),
            ],
        ];

        $response = Http::timeout((int) config('services.midtrans.timeout', 20))
            ->withOptions(['verify' => $this->resolveSslVerifyOption()])
            ->withBasicAuth($this->serverKey(), '')
            ->acceptJson()
            ->post($this->snapApiEndpoint(), $payload);

        $json = $response->json();
        if (! $response->successful() || empty($json['token'])) {
            Log::warning('Midtrans Snap API error', [
                'payment_id' => $payment->id,
                'order_id' => $orderId,
                'http_status' => $response->status(),
                'body' => $response->body(),
            ]);

            $errMessages = is_array($json['error_messages'] ?? null)
                ? implode(', ', $json['error_messages'])
                : ($json['status_message'] ?? 'Gagal membuat transaksi pembayaran Midtrans.');

            throw new RuntimeException((string) $errMessages);
        }

        $payment->update([
            'provider' => 'Midtrans Payment Gateway',
            'midtrans_order_id' => $orderId,
            'snap_token' => (string) $json['token'],
            'snap_redirect_url' => (string) ($json['redirect_url'] ?? ''),
            'midtrans_transaction_status' => 'pending',
        ]);

        return [
            'snap_token' => (string) $json['token'],
            'redirect_url' => (string) ($json['redirect_url'] ?? ''),
            'order_id' => $orderId,
            'client_key' => $this->clientKey(),
            'snap_js_url' => $this->snapJsUrl(),
            'is_production' => $this->isProduction(),
        ];
    }

    /**
     * Fetch live transaction status from Midtrans Core API.
     */
    public function fetchTransactionStatus(string $orderId): array
    {
        if ($this->serverKey() === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum diatur.');
        }

        $response = Http::timeout((int) config('services.midtrans.timeout', 20))
            ->withOptions(['verify' => $this->resolveSslVerifyOption()])
            ->withBasicAuth($this->serverKey(), '')
            ->acceptJson()
            ->get($this->coreApiBaseUrl() . '/' . urlencode($orderId) . '/status');

        $json = $response->json();
        if (! $response->successful() || ! is_array($json)) {
            Log::warning('Midtrans status check failed', [
                'order_id' => $orderId,
                'http_status' => $response->status(),
                'body' => $response->body(),
            ]);

            throw new RuntimeException((string) ($json['status_message'] ?? 'Gagal memeriksa status transaksi di Midtrans.'));
        }

        return $json;
    }

    /**
     * Verify Midtrans HTTP notification SHA-512 signature.
     */
    public function verifySignature(array $payload): bool
    {
        $serverKey = $this->serverKey();
        if ($serverKey === '') {
            return false;
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $providedSignature = (string) ($payload['signature_key'] ?? '');

        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $providedSignature === '') {
            return false;
        }

        $expectedSignature = hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);

        return hash_equals($expectedSignature, $providedSignature);
    }

    /**
     * Apply Midtrans transaction payload (from webhook notification or status API) to local Payment.
     *
     * @return array{payment: Payment, whatsapp: array, settled: bool, transaction_status: string}
     */
    public function syncPaymentWithMidtransPayload(Payment $payment, array $payload, PaymentFulfillmentService $fulfillment): array
    {
        $txStatus = strtolower((string) ($payload['transaction_status'] ?? 'pending'));
        $fraudStatus = isset($payload['fraud_status']) ? strtolower((string) $payload['fraud_status']) : null;
        $paymentType = (string) ($payload['payment_type'] ?? $payment->midtrans_payment_type ?? 'midtrans');
        $transactionId = (string) ($payload['transaction_id'] ?? $payment->midtrans_transaction_id ?? '');
        $orderId = (string) ($payload['order_id'] ?? $payment->midtrans_order_id ?? '');

        if (isset($payload['gross_amount']) && (int) round((float) $payload['gross_amount']) !== (int) $payment->amount) {
            throw new RuntimeException('Nominal pembayaran Midtrans tidak sesuai dengan tagihan.');
        }

        $isSettled = $txStatus === 'settlement'
            || ($txStatus === 'capture' && $fraudStatus !== 'challenge');

        $providerLabel = 'Midtrans (' . Str::upper(str_replace('_', ' ', $paymentType)) . ')';

        if ($isSettled) {
            $result = $fulfillment->markAsPaid($payment, [
                'provider' => $providerLabel,
                'provider_reference' => $orderId ?: $transactionId,
                'midtrans_order_id' => $orderId ?: $payment->midtrans_order_id,
                'midtrans_transaction_status' => $txStatus,
                'midtrans_payment_type' => $paymentType,
                'midtrans_transaction_id' => $transactionId,
            ]);

            return [
                'payment' => $result['payment'],
                'whatsapp' => $result['whatsapp'],
                'settled' => true,
                'transaction_status' => $txStatus,
            ];
        }

        $payment->update([
            'provider' => $providerLabel,
            'provider_reference' => $orderId ?: $payment->provider_reference,
            'midtrans_order_id' => $orderId ?: $payment->midtrans_order_id,
            'midtrans_transaction_status' => $txStatus,
            'midtrans_payment_type' => $paymentType,
            'midtrans_transaction_id' => $transactionId ?: $payment->midtrans_transaction_id,
        ]);

        return [
            'payment' => $payment->fresh(['enrollment.participant.user', 'enrollment.program']),
            'whatsapp' => ['sent' => false, 'status' => 'skipped'],
            'settled' => false,
            'transaction_status' => $txStatus,
        ];
    }

    protected function resolveSslVerifyOption(): bool|string
    {
        if (! config('services.midtrans.verify_ssl', true)) {
            return false;
        }

        $iniCa = trim((string) (ini_get('curl.cainfo') ?: ini_get('openssl.cafile')));
        if ($iniCa === '') {
            $localBundle = storage_path('certs/cacert.pem');
            if (file_exists($localBundle)) {
                return $localBundle;
            }
        }

        return true;
    }
}
