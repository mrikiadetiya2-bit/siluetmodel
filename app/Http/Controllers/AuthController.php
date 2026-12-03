<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        return $this->authenticate($request, 'member');
    }

    public function adminLogin(Request $request): JsonResponse
    {
        return $this->authenticate($request, 'admin');
    }

    public function mentorLogin(Request $request): JsonResponse
    {
        return $this->authenticate($request, 'mentor');
    }

    private function authenticate(Request $request, string $portal): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $remember = $credentials['remember'] ?? false;
        unset($credentials['remember']);

        if (! Auth::attempt($credentials, $remember)) {
            return response()->json(['message' => 'Email atau kata sandi tidak cocok.'], 422);
        }

        /** @var User $user */
        $user = $request->user();

        if ($portal === 'admin') {
            if (! $user->hasAnyRole(['admin', 'superadmin'])) {
                Auth::logout();
                return response()->json([
                    'message' => 'Akun ini bukan akun administrator.',
                ], 403);
            }
            $redirect = '/admin/dashboard';
        } elseif ($portal === 'mentor') {
            if (! $user->hasAnyRole(['mentor'])) {
                Auth::logout();
                return response()->json([
                    'message' => 'Akun ini bukan akun mentor instruktur.',
                ], 403);
            }
            $redirect = '/mentor/program';
        } else {
            if ($user->hasAnyRole(['admin', 'superadmin'])) {
                Auth::logout();
                return response()->json([
                    'message' => 'Akun administrator harus masuk melalui halaman login admin.',
                ], 403);
            }
            if ($user->hasAnyRole(['mentor'])) {
                Auth::logout();
                return response()->json([
                    'message' => 'Akun mentor harus masuk melalui halaman login mentor.',
                ], 403);
            }

            // Sync membership status based on approved + paid enrollments
            $syncedRole = $user->syncMembershipRole();
            $participant = $user->participant()->with(['enrollments.payment'])->first();

            // User can only login as Member/Alumni after Admin approval AND full payment verification
            if (! in_array($syncedRole, ['member', 'alumni'], true)) {
                Auth::logout();

                $approvalStatus = $participant?->approval_status ?? 'pending';

                if ($approvalStatus === 'rejected') {
                    return response()->json([
                        'message' => 'Mohon maaf, pendaftaran Member Anda tidak disetujui oleh Admin. Akun Anda berstatus Free User dan tidak dapat login sebagai Member.',
                        'status_code' => 'rejected',
                    ], 403);
                }

                if ($approvalStatus === 'approved') {
                    $pendingEnrollment = $participant?->enrollments
                        ?->first(fn (Enrollment $e) => $e->status !== 'cancelled' && $e->payment?->status !== 'paid');
                    $payment = $pendingEnrollment?->payment;

                    if ($payment && ! $payment->payment_token) {
                        $payment->update(['payment_token' => Str::random(48)]);
                    }

                    $paymentUrl = $payment?->payment_token
                        ? url('/pembayaran-member/' . $payment->payment_token)
                        : null;

                    $hasUploadedProof = (bool) $payment?->submitted_at;

                    return response()->json([
                        'message' => $hasUploadedProof
                            ? 'Bukti pembayaran Anda sudah dikirim dan sedang menunggu verifikasi pelunasan dari Admin sebelum akun Member aktif.'
                            : 'Pendaftaran Anda telah disetujui Admin! Silakan selesaikan pembayaran kelas terlebih dahulu agar dapat login sebagai Member.',
                        'status_code' => $hasUploadedProof ? 'payment_verification' : 'payment_required',
                        'payment_url' => $paymentUrl,
                    ], 403);
                }

                return response()->json([
                    'message' => 'Pendaftaran Anda sedang menunggu persetujuan Admin. Anda akan menerima pemberitahuan melalui WhatsApp setelah ditinjau.',
                    'status_code' => 'pending_approval',
                ], 403);
            }

            $redirect = '/jadwal-kelas';
        }

        $request->session()->regenerate();

        return response()->json([
            'message' => 'Login berhasil.',
            'role' => $user->role,
            'is_member' => $user->isApprovedMember(),
            'redirect' => $redirect,
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'age' => ['required', 'integer', 'min:4', 'max:80'],
            'height_cm' => ['required', 'integer', 'min:80', 'max:250'],
            'weight_kg' => ['required', 'integer', 'min:12', 'max:250'],
            'gender' => ['required', Rule::in(['Laki-laki', 'Perempuan'])],
            'program_id' => ['required', 'integer', Rule::exists('programs', 'id')->where('status', 'Aktif')],
            'phone' => ['required', 'string', 'min:8', 'max:40'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'role' => ['prohibited'],
        ], [
            'age.required' => 'Umur wajib diisi.',
            'height_cm.required' => 'Tinggi badan (TB) wajib diisi.',
            'weight_kg.required' => 'Berat badan (BB) wajib diisi.',
            'gender.required' => 'Gender wajib dipilih.',
            'program_id.required' => 'Jenis kelas wajib dipilih.',
            'program_id.exists' => 'Jenis kelas yang dipilih tidak tersedia atau tidak aktif.',
            'phone.required' => 'Nomor HP / WhatsApp aktif wajib diisi.',
        ]);

        $program = Program::query()->where('status', 'Aktif')->findOrFail($data['program_id']);

        DB::transaction(function () use ($data, $program) {
            $user = User::create([
                'name' => trim($data['name']),
                'email' => trim(strtolower($data['email'])),
                'password' => $data['password'],
                'role' => 'peserta',
            ]);

            $participant = $user->participant()->create([
                'phone' => trim($data['phone']),
                'age' => (int) $data['age'],
                'height_cm' => (int) $data['height_cm'],
                'weight_kg' => (int) $data['weight_kg'],
                'gender' => $data['gender'],
                'preferred_program_id' => $program->id,
                'approval_status' => 'pending',
            ]);

            $enrollment = Enrollment::create([
                'participant_id' => $participant->id,
                'program_id' => $program->id,
                'status' => 'pending',
            ]);

            Payment::create([
                'enrollment_id' => $enrollment->id,
                'invoice' => 'SMT-' . strtoupper(bin2hex(random_bytes(8))),
                'amount' => $program->price,
                'status' => 'pending',
                'provider' => 'manual',
                'payment_token' => Str::random(48),
            ]);
        });

        // User is NOT logged in automatically; must wait for Admin approval & complete payment first
        return response()->json([
            'message' => 'Pendaftaran berhasil dikirim! Data diri Anda sedang menunggu persetujuan Admin. Anda akan menerima pemberitahuan melalui WhatsApp sebelum melanjutkan pembayaran kelas.',
            'approval_status' => 'pending',
        ], 201);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Logout berhasil.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            return response()->json([
                'message' => 'Password lama tidak sesuai.',
                'errors' => ['current_password' => ['Password lama tidak sesuai.']],
            ], 422);
        }

        $user->update(['password' => $data['password']]);

        return response()->json(['message' => 'Password berhasil diubah.']);
    }
}
