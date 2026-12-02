<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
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
            // Sync membership status automatically on login
            $user->syncMembershipRole();
            $redirect = $user->isApprovedMember() ? '/jadwal-kelas' : '/portal/dashboard';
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
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'role' => ['prohibited'],
            'phone' => ['required', 'string', 'max:40'],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => 'peserta',
        ]);
        $user->participant()->create(['phone' => $data['phone']]);

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json([
            'message' => 'Pendaftaran berhasil. Silakan pilih program kelas dan selesaikan pembayaran untuk menjadi Member resmi.',
            'role' => $user->role,
            'redirect' => '/portal/dashboard',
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
