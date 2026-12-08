<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\PortalRecord;
use App\Services\MidtransService;
use App\Services\PaymentFulfillmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class MemberPaymentController extends Controller
{
    /**
     * Render the Member Class Payment page via unique approval token.
     */
    public function showPage(string $token)
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        return view('pages.member-payment', [
            'token' => $token,
            'payment' => $payment,
        ]);
    }

    /**
     * Fetch payment invoice, Midtrans Snap config, and studio bank account information.
     */
    public function detail(string $token, MidtransService $midtrans): JsonResponse
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        $enrollment = $payment->enrollment;
        $participant = $enrollment?->participant;
        $user = $participant?->user;

        $settings = PortalRecord::query()->where('type', 'settings')->first()?->data ?? [];
        $midtransEnabled = $midtrans->isConfigured();

        return response()->json([
            'payment' => [
                'id' => $payment->id,
                'invoice' => $payment->invoice,
                'amount' => $payment->amount,
                'status' => $payment->status,
                'provider' => $payment->provider,
                'provider_reference' => $payment->provider_reference,
                'proof_url' => $payment->proof_path ? '/storage/' . ltrim($payment->proof_path, '/') : null,
                'submitted_at' => $payment->submitted_at?->toIso8601String(),
                'paid_at' => $payment->paid_at?->toIso8601String(),
            ],
            'midtrans' => [
                'enabled' => $midtransEnabled,
                'is_production' => $midtrans->isProduction(),
                'client_key' => $midtransEnabled ? $midtrans->clientKey() : null,
                'snap_js_url' => $midtransEnabled ? $midtrans->snapJsUrl() : null,
                'order_id' => $payment->midtrans_order_id,
                'snap_token' => $payment->snap_token,
                'redirect_url' => $payment->snap_redirect_url,
                'transaction_status' => $payment->midtrans_transaction_status,
                'payment_type' => $payment->midtrans_payment_type,
            ],
            'applicant' => [
                'name' => $user?->name,
                'email' => $user?->email,
                'phone' => $participant?->phone,
                'age' => $participant?->age,
                'height_cm' => $participant?->height_cm,
                'weight_kg' => $participant?->weight_kg,
                'gender' => $participant?->gender,
                'approval_status' => $participant?->approval_status,
                'role' => $user?->role,
            ],
            'program' => [
                'id' => $enrollment?->program?->id,
                'title' => $enrollment?->program?->title,
                'category' => $enrollment?->program?->category,
                'duration' => $enrollment?->program?->duration,
                'price' => $enrollment?->program?->price,
            ],
            'bank_accounts' => [
                'bca' => $settings['bcaAccount'] ?? '8830-1928-33 (a.n. Siluet Model Tala)',
                'mandiri' => $settings['mandiriAccount'] ?? '137-00-9821-445 (a.n. Siluet Model Tala)',
                'whatsapp' => $settings['whatsapp'] ?? '+62 823-3498-4149',
            ],
        ]);
    }

    /**
     * Create (or reuse) a Midtrans Snap token for the approved applicant's class payment.
     */
    public function createSnapToken(Request $request, string $token, MidtransService $midtrans): JsonResponse
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        $participant = $payment->enrollment?->participant;
        if (! $participant || $participant->approval_status !== 'approved') {
            return response()->json([
                'message' => 'Pembayaran hanya tersedia bagi pendaftar yang sudah disetujui oleh Admin.',
            ], 403);
        }

        if ($payment->status === 'paid') {
            return response()->json([
                'message' => 'Pembayaran Anda sudah berstatus LUNAS. Anda sudah dapat login sebagai Member.',
            ], 422);
        }

        try {
            $snap = $midtrans->createSnapTransaction($payment, $request->boolean('refresh'));

            return response()->json($snap);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage() ?: 'Gagal menginisiasi pembayaran Midtrans.',
            ], 422);
        }
    }

    /**
     * Query Midtrans API directly for the latest transaction status (critical for localhost & finish redirects).
     */
    public function checkMidtransStatus(string $token, MidtransService $midtrans, PaymentFulfillmentService $fulfillment): JsonResponse
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        if ($payment->status === 'paid') {
            return response()->json([
                'settled' => true,
                'status' => 'paid',
                'transaction_status' => $payment->midtrans_transaction_status ?: 'settlement',
                'payment_type' => $payment->midtrans_payment_type,
                'message' => 'Pembayaran sudah berstatus LUNAS dan akun Member Anda aktif.',
            ]);
        }

        if (! $payment->midtrans_order_id) {
            return response()->json([
                'message' => 'Belum ada transaksi Midtrans yang dimulai untuk tagihan ini.',
            ], 422);
        }

        try {
            $statusPayload = $midtrans->fetchTransactionStatus($payment->midtrans_order_id);
            $sync = $midtrans->syncPaymentWithMidtransPayload($payment, $statusPayload, $fulfillment);

            return response()->json([
                'settled' => $sync['settled'],
                'status' => $sync['payment']->status,
                'transaction_status' => $sync['transaction_status'],
                'payment_type' => $sync['payment']->midtrans_payment_type,
                'whatsapp' => $sync['whatsapp'],
                'message' => $sync['settled']
                    ? 'Pembayaran berhasil dikonfirmasi oleh Midtrans! Akun Member Anda kini aktif.'
                    : 'Status transaksi Midtrans saat ini: ' . strtoupper($sync['transaction_status']) . '. Silakan selesaikan pembayaran Anda.',
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage() ?: 'Gagal mengecek status pembayaran ke Midtrans.',
            ], 422);
        }
    }

    /**
     * Handle Midtrans server-to-server HTTP notification webhook (CSRF-exempt).
     */
    public function midtransNotification(Request $request, MidtransService $midtrans, PaymentFulfillmentService $fulfillment): JsonResponse
    {
        $payload = $request->all();

        if (! $midtrans->verifySignature($payload)) {
            Log::warning('Midtrans webhook rejected: invalid signature', [
                'order_id' => $payload['order_id'] ?? null,
            ]);

            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $payment = Payment::query()
            ->where('midtrans_order_id', $orderId)
            ->orWhere('invoice', $orderId)
            ->first();

        if (! $payment) {
            return response()->json(['message' => 'Payment record not found.'], 404);
        }

        try {
            $sync = $midtrans->syncPaymentWithMidtransPayload($payment, $payload, $fulfillment);

            return response()->json([
                'message' => 'Notification processed.',
                'settled' => $sync['settled'],
                'status' => $sync['payment']->status,
                'transaction_status' => $sync['transaction_status'],
            ]);
        } catch (Throwable $e) {
            Log::warning('Midtrans webhook processing failed', [
                'order_id' => $orderId,
                'error' => $e->getMessage(),
            ]);

            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    /**
     * Fallback: Submit manual payment proof for an approved applicant's class invoice.
     */
    public function submitProof(Request $request, string $token): JsonResponse
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        $participant = $payment->enrollment?->participant;
        if (! $participant || $participant->approval_status !== 'approved') {
            return response()->json([
                'message' => 'Pembayaran hanya tersedia bagi pendaftar yang sudah disetujui oleh Admin.',
            ], 403);
        }

        if ($payment->status === 'paid') {
            return response()->json([
                'message' => 'Pembayaran Anda sudah berstatus LUNAS. Anda sudah dapat login sebagai Member.',
            ], 422);
        }

        $validated = $request->validate([
            'provider' => ['required', 'string', 'max:60'],
            'provider_reference' => ['required', 'string', 'max:120'],
            'proof' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ], [
            'provider.required' => 'Pilih metode atau bank tujuan pembayaran.',
            'provider_reference.required' => 'Nama pengirim / nomor referensi transfer wajib diisi.',
            'proof.required' => 'Bukti transfer wajib diunggah.',
            'proof.mimes' => 'Format bukti pembayaran harus JPG, PNG, WEBP, atau PDF.',
        ]);

        $path = $request->file('proof')->store('payment-proofs', 'public');

        $payment->update([
            'status' => 'pending',
            'provider' => trim($validated['provider']),
            'provider_reference' => trim($validated['provider_reference']),
            'proof_path' => $path,
            'submitted_at' => now(),
        ]);

        return response()->json([
            'message' => 'Bukti pembayaran berhasil dikirim! Admin akan segera memverifikasi pelunasan Anda dan mengirimkan notifikasi WhatsApp untuk akses login Member.',
            'proof_url' => '/storage/' . $path,
            'submitted_at' => $payment->submitted_at?->toIso8601String(),
        ]);
    }
}
