<?php

namespace App\Services;

use App\Models\Participant;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class FonnteService
{
    /**
     * Send a WhatsApp message via Fonnte REST API.
     *
     * @return array{sent:bool, status:string, detail:string, target:string}
     */
    public function sendWhatsApp(?string $phone, string $message): array
    {
        $target = $this->normalizePhone($phone);
        if ($target === '') {
            return [
                'sent' => false,
                'status' => 'skipped',
                'detail' => 'Nomor WhatsApp pengguna kosong atau tidak valid.',
                'target' => '',
            ];
        }

        $token = (string) (config('services.fonnte.token') ?: env('FONNTE_TOKEN', ''));
        $endpoint = (string) config('services.fonnte.endpoint', 'https://api.fonnte.com/send');
        $countryCode = (string) config('services.fonnte.country_code', '62');
        $timeout = (int) config('services.fonnte.timeout', 15);

        if ($token === '') {
            Log::info('Fonnte WA skipped because FONNTE_TOKEN is not configured', [
                'target' => $target,
                'message_preview' => mb_substr($message, 0, 120),
            ]);

            return [
                'sent' => false,
                'status' => 'token_missing',
                'detail' => 'FONNTE_TOKEN belum diatur di .env sehingga notifikasi WA hanya dicatat di log.',
                'target' => $target,
            ];
        }

        try {
            $response = Http::timeout($timeout)
                ->withOptions([
                    'verify' => $this->resolveSslVerifyOption(),
                ])
                ->withHeaders([
                    'Authorization' => $token,
                ])
                ->asForm()
                ->post($endpoint, [
                    'target' => $target,
                    'message' => $message,
                    'countryCode' => $countryCode,
                ]);

            $json = $response->json();
            $ok = $response->successful() && (($json['status'] ?? true) !== false);

            if (! $ok) {
                Log::warning('Fonnte API returned failure response', [
                    'target' => $target,
                    'http_status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return [
                    'sent' => false,
                    'status' => 'failed',
                    'detail' => (string) ($json['reason'] ?? 'Gagal mengirim pesan melalui Fonnte API.'),
                    'target' => $target,
                ];
            }

            return [
                'sent' => true,
                'status' => 'sent',
                'detail' => 'Notifikasi WhatsApp berhasil dikirim via Fonnte.',
                'target' => $target,
            ];
        } catch (\Throwable $e) {
            Log::error('Fonnte API exception', [
                'target' => $target,
                'error' => $e->getMessage(),
            ]);

            return [
                'sent' => false,
                'status' => 'error',
                'detail' => 'Terjadi gangguan koneksi ke server Fonnte: ' . $e->getMessage(),
                'target' => $target,
            ];
        }
    }

    /**
     * Send WhatsApp approval notification with direct class payment URL.
     */
    public function sendRegistrationApproved(
        User $user,
        Participant $participant,
        ?Program $program,
        Payment $payment,
        string $paymentUrl
    ): array {
        $programTitle = $program?->title ?: 'Program Modeling';
        $amountFormatted = 'Rp ' . number_format($payment->amount, 0, ',', '.');

        $message = "Halo *{$user->name}*! ✨\n\n"
            . "Selamat, pendaftaran Anda di *Siluet Model Tala* telah *DISETUJUI* oleh Admin! 🦌🎉\n\n"
            . "*Detail Pendaftaran:*\n"
            . "• Kelas: {$programTitle}\n"
            . "• Invoice: {$payment->invoice}\n"
            . "• Biaya Kelas: *{$amountFormatted}*\n\n"
            . "Silakan lanjutkan dan lunasi pembayaran kelas Anda melalui halaman sistem berikut:\n"
            . "{$paymentUrl}\n\n"
            . "Setelah pembayaran lunas diverifikasi Admin, akun Anda otomatis aktif dan Anda dapat login sebagai *Member* menggunakan email (*{$user->email}*) dan password yang sudah Anda daftarkan.\n\n"
            . "Terima kasih,\n*Siluet Model Tala Academy*";

        return $this->sendWhatsApp($participant->phone, $message);
    }

    /**
     * Send WhatsApp rejection notification informing Free User status.
     */
    public function sendRegistrationRejected(
        User $user,
        Participant $participant,
        ?Program $program,
        ?string $reason = null
    ): array {
        $programTitle = $program?->title ?: 'Program Modeling';
        $reasonLine = $reason ? "\n*Catatan Admin:* {$reason}\n" : "\n";

        $message = "Halo *{$user->name}*,\n\n"
            . "Terima kasih telah mendaftar di *Siluet Model Tala* untuk kelas *{$programTitle}*.\n"
            . "Mohon maaf, saat ini pengajuan keanggotaan Member Anda *BELUM DAPAT DISETUJUI* oleh Admin.{$reasonLine}\n"
            . "Akun Anda tetap terdaftar sebagai *Free User* untuk menikmati informasi publik kami dan tidak dapat login ke portal Member.\n\n"
            . "Jika membutuhkan informasi lebih lanjut, silakan hubungi admin studio kami.\n"
            . "*Siluet Model Tala Academy*";

        return $this->sendWhatsApp($participant->phone, $message);
    }

    /**
     * Send WhatsApp notification once payment is verified & Member account is active.
     */
    public function sendPaymentVerified(User $user, Participant $participant, ?Program $program, string $loginUrl): array
    {
        $programTitle = $program?->title ?: 'Program Modeling';

        $message = "Halo *{$user->name}*! 🌟\n\n"
            . "Pembayaran Anda untuk kelas *{$programTitle}* telah *LUNAS & TERVERIFIKASI*!\n\n"
            . "Akun Anda sekarang resmi aktif sebagai *Member Siluet Model Tala*. Silakan login melalui:\n"
            . "{$loginUrl}\n\n"
            . "Gunakan email (*{$user->email}*) dan password yang Anda daftarkan untuk mengakses menu *Jadwal Kelas* Anda. Sampai jumpa di studio! 👠✨";

        return $this->sendWhatsApp($participant->phone, $message);
    }

    /**
     * Send WhatsApp notification if payment proof is rejected.
     */
    public function sendPaymentRejected(User $user, Participant $participant, ?Program $program, string $paymentUrl): array
    {
        $programTitle = $program?->title ?: 'Program Modeling';

        $message = "Halo *{$user->name}*,\n\n"
            . "Mohon maaf, verifikasi pembayaran Anda untuk kelas *{$programTitle}* belum dapat disetujui (bukti transfer tidak sesuai/belum terbaca).\n\n"
            . "Silakan unggah ulang bukti pembayaran Anda melalui link berikut:\n"
            . "{$paymentUrl}\n\n"
            . "*Siluet Model Tala Academy*";

        return $this->sendWhatsApp($participant->phone, $message);
    }

    /**
     * Send 6-digit OTP code via Fonnte WhatsApp for forgot/reset password flow.
     */
    public function sendPasswordResetOtp(User $user, ?string $phone, string $otp): array
    {
        $message = "Halo *{$user->name}*,\n\n"
            . "Berikut kode OTP untuk mengatur ulang kata sandi akun *Siluet Model Tala* Anda:\n\n"
            . "Kode OTP: *{$otp}*\n"
            . "(Berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.)\n\n"
            . "*Siluet Model Tala Academy*";

        return $this->sendWhatsApp($phone, $message);
    }

    /**
     * Normalize Indonesian phone numbers to international digits (e.g. 0812xxx -> 62812xxx).
     */
    public function normalizePhone(?string $phone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);
        if (! $digits) {
            return '';
        }

        if (str_starts_with($digits, '0')) {
            return '62' . substr($digits, 1);
        }

        if (str_starts_with($digits, '8')) {
            return '62' . $digits;
        }

        return $digits;
    }

    /**
     * Resolve SSL CA bundle path for cURL, falling back to project cacert.pem on Windows PHP.
     */
    protected function resolveSslVerifyOption(): bool|string
    {
        if (! config('services.fonnte.verify_ssl', true)) {
            return false;
        }

        $customBundle = config('services.fonnte.ca_bundle');
        if (is_string($customBundle) && $customBundle !== '' && file_exists($customBundle)) {
            return $customBundle;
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
