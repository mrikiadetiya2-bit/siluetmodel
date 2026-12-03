<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\PortalRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
     * Fetch payment invoice and studio bank account information.
     */
    public function detail(string $token): JsonResponse
    {
        $payment = Payment::with(['enrollment.participant.user', 'enrollment.program'])
            ->where('payment_token', $token)
            ->firstOrFail();

        $enrollment = $payment->enrollment;
        $participant = $enrollment?->participant;
        $user = $participant?->user;

        $settings = PortalRecord::query()->where('type', 'settings')->first()?->data ?? [];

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
     * Submit payment proof for an approved applicant's class invoice.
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
