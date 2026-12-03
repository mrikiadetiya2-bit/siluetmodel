<?php

namespace App\Http\Controllers;

use App\Models\Participant;
use App\Models\User;
use App\Services\FonnteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class MemberProfileController extends Controller
{
    /**
     * Show Member/Alumni profile page.
     */
    public function showPage(Request $request)
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'superadmin'])) {
            return redirect('/admin/pengaturan');
        }
        if ($user->hasAnyRole(['mentor'])) {
            return redirect('/mentor/program');
        }

        return view('pages.member-profile');
    }

    /**
     * Return authenticated member profile & biodata.
     */
    public function show(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $participant = $user->participant()->first();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'is_member' => $user->isApprovedMember(),
                'avatar_url' => $user->avatar_url,
            ],
            'participant' => [
                'phone' => $participant?->phone ?? '',
                'age' => $participant?->age,
                'height_cm' => $participant?->height_cm,
                'weight_kg' => $participant?->weight_kg,
                'gender' => $participant?->gender ?? '',
                'approval_status' => $participant?->approval_status ?? 'pending',
            ],
        ]);
    }

    /**
     * Update member profile photo, phone number, email, and biodata.
     */
    public function update(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => ['required', 'string', 'min:8', 'max:40'],
            'age' => ['nullable', 'integer', 'min:4', 'max:80'],
            'height_cm' => ['nullable', 'integer', 'min:80', 'max:250'],
            'weight_kg' => ['nullable', 'integer', 'min:12', 'max:250'],
            'gender' => ['nullable', Rule::in(['Laki-laki', 'Perempuan'])],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_avatar' => ['nullable', 'boolean'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.unique' => 'Email ini sudah digunakan oleh akun lain.',
            'phone.required' => 'Nomor telepon / WhatsApp wajib diisi.',
            'avatar.image' => 'File foto profil harus berupa gambar.',
            'avatar.mimes' => 'Format foto profil harus JPG, PNG, atau WEBP.',
            'avatar.max' => 'Ukuran foto profil maksimal 5 MB.',
        ]);

        $avatarPath = $user->avatar_path;

        if ($request->boolean('remove_avatar') && $avatarPath) {
            Storage::disk('public')->delete($avatarPath);
            $avatarPath = null;
        }

        if ($request->hasFile('avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = $request->file('avatar')->store('avatars', 'public');
        }

        $user->update([
            'name' => trim($validated['name']),
            'email' => trim(strtolower($validated['email'])),
            'avatar_path' => $avatarPath,
        ]);

        $participantData = ['phone' => trim($validated['phone'])];
        foreach (['age', 'height_cm', 'weight_kg', 'gender'] as $field) {
            if (array_key_exists($field, $validated) && $validated[$field] !== null && $validated[$field] !== '') {
                $participantData[$field] = $validated[$field];
            }
        }

        $participant = Participant::updateOrCreate(
            ['user_id' => $user->id],
            $participantData
        );

        return response()->json([
            'message' => 'Profil member berhasil diperbarui!',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'is_member' => $user->isApprovedMember(),
                'avatar_url' => $user->fresh()->avatar_url,
            ],
            'participant' => [
                'phone' => $participant->phone,
                'age' => $participant->age,
                'height_cm' => $participant->height_cm,
                'weight_kg' => $participant->weight_kg,
                'gender' => $participant->gender,
                'approval_status' => $participant->approval_status,
            ],
        ]);
    }

    /**
     * Send 6-digit OTP to authenticated member's WhatsApp when they forgot their old password.
     */
    public function sendAuthenticatedOtp(Request $request, FonnteService $fonnte): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $phone = $user->participant?->phone;

        if (! $phone) {
            return response()->json([
                'message' => 'Nomor WhatsApp belum terdaftar pada profil Anda. Silakan simpan nomor WhatsApp terlebih dahulu.',
            ], 422);
        }

        $otp = (string) random_int(100000, 999999);
        $cacheKey = 'member_pwd_otp_' . $user->id;
        Cache::put($cacheKey, [
            'otp' => Hash::make($otp),
            'attempts' => 0,
        ], now()->addMinutes(15));

        $waResult = $fonnte->sendPasswordResetOtp($user, $phone, $otp);

        return response()->json([
            'message' => $waResult['sent']
                ? 'Kode OTP 6 digit telah dikirim ke WhatsApp Anda (' . $this->maskPhone($phone) . ').'
                : 'Kode OTP telah dibuat, namun pengiriman WA gagal: ' . ($waResult['detail'] ?? 'Cek koneksi Fonnte.'),
            'whatsapp' => $waResult,
            'masked_phone' => $this->maskPhone($phone),
        ], $waResult['sent'] ? 200 : 422);
    }

    /**
     * Update authenticated member's password using either current password or WhatsApp OTP (forgot old password).
     */
    public function updatePassword(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $mode = $request->string('mode', 'current')->toString();

        $rules = [
            'mode' => ['sometimes', Rule::in(['current', 'otp'])],
            'password' => ['required', 'confirmed', Password::min(8)],
        ];

        if ($mode === 'otp') {
            $rules['otp'] = ['required', 'string', 'size:6'];
        } else {
            $rules['current_password'] = ['required', 'string'];
        }

        $validated = $request->validate($rules, [
            'current_password.required' => 'Kata sandi lama wajib diisi.',
            'otp.required' => 'Kode OTP 6 digit wajib diisi.',
            'otp.size' => 'Kode OTP harus 6 digit angka.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        if ($mode === 'otp') {
            $cacheKey = 'member_pwd_otp_' . $user->id;
            $stored = Cache::get($cacheKey);

            if (! is_array($stored) || empty($stored['otp'])) {
                return response()->json([
                    'message' => 'Kode OTP belum diminta atau sudah kedaluwarsa. Silakan kirim ulang kode OTP.',
                ], 422);
            }

            if (($stored['attempts'] ?? 0) >= 5) {
                Cache::forget($cacheKey);
                return response()->json([
                    'message' => 'Terlalu banyak percobaan OTP. Silakan minta kode OTP baru.',
                ], 422);
            }

            if (! Hash::check(trim($validated['otp']), $stored['otp'])) {
                $stored['attempts'] = ($stored['attempts'] ?? 0) + 1;
                Cache::put($cacheKey, $stored, now()->addMinutes(15));
                return response()->json([
                    'message' => 'Kode OTP tidak valid.',
                    'errors' => ['otp' => ['Kode OTP tidak sesuai.']],
                ], 422);
            }

            Cache::forget($cacheKey);
        } else {
            if (! Hash::check($validated['current_password'], $user->password)) {
                return response()->json([
                    'message' => 'Kata sandi lama tidak sesuai.',
                    'errors' => ['current_password' => ['Kata sandi lama tidak sesuai.']],
                ], 422);
            }
        }

        $user->update(['password' => $validated['password']]);

        return response()->json([
            'message' => 'Kata sandi berhasil diperbarui!',
        ]);
    }

    /**
     * Public Guest Forgot Password Step 1: Request 6-digit OTP via WhatsApp Fonnte by Email or Phone.
     */
    public function requestForgotPasswordOtp(Request $request, FonnteService $fonnte): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:255'],
        ], [
            'identifier.required' => 'Masukkan email atau nomor WhatsApp yang terdaftar.',
        ]);

        $user = $this->findMemberByIdentifier($validated['identifier'], $fonnte);
        if (! $user || ! $user->participant?->phone) {
            return response()->json([
                'message' => 'Akun Member/Alumni dengan email atau nomor WhatsApp tersebut tidak ditemukan.',
            ], 404);
        }

        if (! $user->isApprovedMember()) {
            return response()->json([
                'message' => 'Reset password portal Member hanya tersedia bagi akun Member atau Alumni yang sudah aktif.',
            ], 403);
        }

        $otp = (string) random_int(100000, 999999);
        $cacheKey = 'guest_pwd_otp_' . $user->id;
        Cache::put($cacheKey, [
            'otp' => Hash::make($otp),
            'attempts' => 0,
        ], now()->addMinutes(15));

        $phone = $user->participant->phone;
        $waResult = $fonnte->sendPasswordResetOtp($user, $phone, $otp);

        return response()->json([
            'message' => $waResult['sent']
                ? 'Kode OTP reset password telah dikirim ke WhatsApp (' . $this->maskPhone($phone) . ').'
                : 'Gagal mengirim OTP ke WhatsApp: ' . ($waResult['detail'] ?? 'Periksa konfigurasi Fonnte.'),
            'masked_phone' => $this->maskPhone($phone),
            'whatsapp' => $waResult,
        ], $waResult['sent'] ? 200 : 422);
    }

    /**
     * Public Guest Forgot Password Step 2: Verify OTP & set new password.
     */
    public function resetForgotPassword(Request $request, FonnteService $fonnte): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:255'],
            'otp' => ['required', 'string', 'size:6'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [
            'otp.size' => 'Kode OTP harus 6 digit angka.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        $user = $this->findMemberByIdentifier($validated['identifier'], $fonnte);
        if (! $user) {
            return response()->json(['message' => 'Akun tidak ditemukan.'], 404);
        }

        $cacheKey = 'guest_pwd_otp_' . $user->id;
        $stored = Cache::get($cacheKey);

        if (! is_array($stored) || empty($stored['otp'])) {
            return response()->json([
                'message' => 'Kode OTP belum diminta atau sudah kedaluwarsa.',
            ], 422);
        }

        if (($stored['attempts'] ?? 0) >= 5) {
            Cache::forget($cacheKey);
            return response()->json([
                'message' => 'Terlalu banyak percobaan OTP. Silakan minta kode OTP baru.',
            ], 422);
        }

        if (! Hash::check(trim($validated['otp']), $stored['otp'])) {
            $stored['attempts'] = ($stored['attempts'] ?? 0) + 1;
            Cache::put($cacheKey, $stored, now()->addMinutes(15));
            return response()->json([
                'message' => 'Kode OTP tidak valid.',
                'errors' => ['otp' => ['Kode OTP tidak sesuai.']],
            ], 422);
        }

        $user->update(['password' => $validated['password']]);
        Cache::forget($cacheKey);

        return response()->json([
            'message' => 'Kata sandi berhasil direset! Silakan login dengan kata sandi baru Anda.',
        ]);
    }

    private function findMemberByIdentifier(string $identifier, FonnteService $fonnte): ?User
    {
        $clean = trim($identifier);
        if (str_contains($clean, '@')) {
            return User::with('participant')
                ->whereRaw('LOWER(email) = ?', [strtolower($clean)])
                ->whereIn('role', ['member', 'alumni', 'peserta'])
                ->first();
        }

        $normalizedTarget = $fonnte->normalizePhone($clean);
        if ($normalizedTarget === '') {
            return null;
        }

        $participants = Participant::with('user')
            ->whereHas('user', fn ($q) => $q->whereIn('role', ['member', 'alumni', 'peserta']))
            ->get();

        foreach ($participants as $participant) {
            if ($fonnte->normalizePhone($participant->phone) === $normalizedTarget) {
                return $participant->user;
            }
        }

        return null;
    }

    private function maskPhone(string $phone): string
    {
        $clean = preg_replace('/\D+/', '', $phone);
        if (strlen($clean) <= 6) {
            return $clean;
        }

        return substr($clean, 0, 4) . str_repeat('*', max(2, strlen($clean) - 7)) . substr($clean, -3);
    }
}
