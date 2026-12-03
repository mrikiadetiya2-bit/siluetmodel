<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use App\Models\Participant;
use App\Models\Payment;
use App\Models\PortalRecord;
use App\Models\Program;
use App\Services\FonnteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class DashboardController extends Controller
{
    public function students(Request $request): JsonResponse
    {
        $query = Participant::query()
            ->with([
                'user:id,name,email,role',
                'preferredProgram:id,title,category,price',
            ])
            ->withCount('enrollments')
            ->with(['enrollments' => fn ($q) => $q->with(['program:id,title,price', 'payment'])->latest()])
            ->latest();

        if ($search = $request->string('search')->trim()->toString()) {
            $query->whereHas('user', fn ($users) => $users->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"));
        }

        if ($approval = $request->string('approval_status')->trim()->toString()) {
            $query->where('approval_status', $approval);
        }

        return response()->json($query->paginate(min($request->integer('per_page', 50), 200)));
    }

    /**
     * Admin approves a registered candidate so they can proceed to class payment,
     * and automatically dispatches a Fonnte WhatsApp notification.
     */
    public function approveStudent(Request $request, Participant $participant, FonnteService $fonnte): JsonResponse
    {
        $validated = $request->validate([
            'program_id' => ['nullable', 'integer', 'exists:programs,id'],
        ]);

        $user = $participant->user;
        if (! $user) {
            return response()->json(['message' => 'Akun pengguna tidak ditemukan.'], 404);
        }

        $result = DB::transaction(function () use ($participant, $validated) {
            $programId = $validated['program_id']
                ?? $participant->preferred_program_id
                ?? $participant->enrollments()->latest()->value('program_id')
                ?? Program::query()->where('status', 'Aktif')->value('id');

            $program = $programId ? Program::find($programId) : null;

            $participant->update([
                'approval_status' => 'approved',
                'approved_at' => now(),
                'rejection_reason' => null,
                'preferred_program_id' => $program?->id ?? $participant->preferred_program_id,
            ]);

            // Ensure there is an active enrollment & payment invoice with token
            $enrollment = $participant->enrollments()
                ->where('status', '!=', 'cancelled')
                ->latest()
                ->first();

            if (! $enrollment && $program) {
                $enrollment = Enrollment::create([
                    'participant_id' => $participant->id,
                    'program_id' => $program->id,
                    'status' => 'pending',
                ]);
            } elseif ($enrollment && $program && $enrollment->program_id !== $program->id && $enrollment->payment?->status !== 'paid') {
                $enrollment->update(['program_id' => $program->id]);
                $enrollment->payment?->update(['amount' => $program->price]);
            }

            $payment = $enrollment?->payment;
            if ($enrollment && ! $payment) {
                $payment = Payment::create([
                    'enrollment_id' => $enrollment->id,
                    'invoice' => 'SMT-' . strtoupper(bin2hex(random_bytes(8))),
                    'amount' => $program?->price ?? 0,
                    'status' => 'pending',
                    'provider' => 'manual',
                    'payment_token' => Str::random(48),
                ]);
            } elseif ($payment && ! $payment->payment_token) {
                $payment->update(['payment_token' => Str::random(48)]);
            }

            return [
                'program' => $program ?? $enrollment?->program,
                'payment' => $payment?->fresh(),
            ];
        });

        $payment = $result['payment'];
        $program = $result['program'];
        $paymentUrl = $payment?->payment_token
            ? url('/pembayaran-member/' . $payment->payment_token)
            : url('/login');

        $waResult = $payment
            ? $fonnte->sendRegistrationApproved($user, $participant->fresh(), $program, $payment, $paymentUrl)
            : ['sent' => false, 'status' => 'skipped', 'detail' => 'Belum ada tagihan kelas untuk peserta ini.', 'target' => ''];

        return response()->json([
            'message' => "Pendaftaran {$user->name} telah disetujui.",
            'participant' => $participant->fresh()->load(['user:id,name,email,role', 'preferredProgram:id,title,category,price', 'enrollments.program', 'enrollments.payment']),
            'payment_url' => $paymentUrl,
            'whatsapp' => $waResult,
        ]);
    }

    /**
     * Admin rejects a registered candidate -> remains a Free User and receives Fonnte WA notification.
     */
    public function rejectStudent(Request $request, Participant $participant, FonnteService $fonnte): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $participant->user;
        if (! $user) {
            return response()->json(['message' => 'Akun pengguna tidak ditemukan.'], 404);
        }

        $reason = trim((string) ($validated['reason'] ?? ''));

        DB::transaction(function () use ($participant, $user, $reason) {
            $participant->update([
                'approval_status' => 'rejected',
                'rejection_reason' => $reason !== '' ? $reason : null,
            ]);

            foreach ($participant->enrollments()->where('status', 'pending')->with('payment')->get() as $enrollment) {
                $enrollment->update(['status' => 'cancelled']);
                if ($enrollment->payment && $enrollment->payment->status === 'pending') {
                    $enrollment->payment->update(['status' => 'rejected']);
                }
            }

            // Ensure rejected user remains free user ('peserta')
            if (in_array($user->role, ['member', 'alumni', 'peserta'], true)) {
                $user->forceFill(['role' => 'peserta'])->save();
            }
        });

        $program = $participant->preferredProgram ?? $participant->enrollments()->with('program')->latest()->first()?->program;
        $waResult = $fonnte->sendRegistrationRejected($user, $participant->fresh(), $program, $reason !== '' ? $reason : null);

        return response()->json([
            'message' => "Pendaftaran {$user->name} ditolak. Status pengguna tetap sebagai Free User.",
            'participant' => $participant->fresh()->load(['user:id,name,email,role', 'preferredProgram:id,title,category,price', 'enrollments.program', 'enrollments.payment']),
            'whatsapp' => $waResult,
        ]);
    }

    /**
     * Re-send the latest approval/rejection WhatsApp notification via Fonnte.
     */
    public function resendWhatsApp(Participant $participant, FonnteService $fonnte): JsonResponse
    {
        $user = $participant->user;
        if (! $user) {
            return response()->json(['message' => 'Akun pengguna tidak ditemukan.'], 404);
        }

        $enrollment = $participant->enrollments()->with(['program', 'payment'])->latest()->first();
        $program = $participant->preferredProgram ?? $enrollment?->program;

        if ($participant->approval_status === 'approved') {
            $payment = $enrollment?->payment;
            if (! $payment) {
                return response()->json(['message' => 'Belum ada tagihan pembayaran untuk peserta ini.'], 422);
            }
            if (! $payment->payment_token) {
                $payment->update(['payment_token' => Str::random(48)]);
            }
            $waResult = $fonnte->sendRegistrationApproved(
                $user,
                $participant,
                $program,
                $payment,
                url('/pembayaran-member/' . $payment->payment_token)
            );
        } elseif ($participant->approval_status === 'rejected') {
            $waResult = $fonnte->sendRegistrationRejected(
                $user,
                $participant,
                $program,
                $participant->rejection_reason
            );
        } else {
            return response()->json(['message' => 'Peserta masih berstatus Pending. Klik Setujui atau Tolak terlebih dahulu.'], 422);
        }

        return response()->json([
            'message' => $waResult['sent'] ? 'Pesan WhatsApp berhasil dikirim ulang via Fonnte.' : ($waResult['detail'] ?? 'Gagal mengirim pesan WhatsApp.'),
            'whatsapp' => $waResult,
        ], $waResult['sent'] ? 200 : 422);
    }

    public function updateStudentRole(Request $request, Participant $participant): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', Rule::in(['peserta', 'member', 'alumni'])],
        ]);

        if ($participant->user) {
            $participant->user->forceFill(['role' => $validated['role']])->save();
        }

        return response()->json($participant->fresh()->load('user:id,name,email,role'));
    }

    public function reports(Request $request): JsonResponse
    {
        $from = $request->date('from')?->startOfDay();
        $to = $request->date('to')?->endOfDay();
        $enrollments = Enrollment::query()
            ->with(['program:id,title', 'participant.user:id,name,email,role', 'payment'])
            ->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('created_at', '<=', $to));

        return response()->json([
            'enrollments' => (clone $enrollments)->latest()->paginate(min($request->integer('per_page', 50), 100)),
            'by_program' => (clone $enrollments)->select('program_id', DB::raw('count(*) as enrollment_count'))->groupBy('program_id')->with('program:id,title')->get(),
            'statistics' => [
                'participants' => Participant::count(),
                'enrollments' => Enrollment::count(),
                'activePrograms' => Program::where('status', 'Aktif')->count(),
            ],
            'payments' => [
                'pending' => Payment::where('status', 'pending')->count(),
                'paid_count' => Payment::where('status', 'paid')->count(),
                'verified_revenue' => Payment::where('status', 'paid')->sum('amount'),
            ],
        ]);
    }

    public function show(Request $request)
    {
        $user = $request->user();
        $role = $user->role;

        if (! $request->wantsJson()) {
            if (in_array($role, ['admin', 'superadmin'], true)) {
                return redirect('/admin/dashboard');
            }
            if ($role === 'mentor') {
                return redirect('/mentor/program');
            }
            return view('portal.dashboard');
        }

        if (in_array($role, ['admin', 'superadmin'], true)) {
            return response()->json([
                'role' => $role,
                'statistics' => [
                    'activePrograms' => Program::where('status', 'Aktif')->count(),
                    'participants' => Participant::count(),
                    'enrollments' => Enrollment::count(),
                    'pendingPayments' => Payment::where('status', 'pending')->count(),
                    'successfulPayments' => Payment::where('status', 'paid')->count(),
                ],
            ]);
        }

        if ($role === 'mentor') {
            return response()->json([
                'role' => 'mentor',
                'redirect' => '/mentor/program',
            ]);
        }

        $syncedRole = $user->syncMembershipRole();
        $enrollments = $user->participant?->enrollments()
            ->with(['program', 'payment'])
            ->latest()
            ->get() ?? collect();

        $certificates = PortalRecord::query()
            ->where('type', 'certificate')
            ->where('status', 'Aktif')
            ->latest()
            ->get()
            ->filter(fn (PortalRecord $r) => strtolower((string) ($r->data['studentEmail'] ?? '')) === strtolower($user->email))
            ->map(fn (PortalRecord $r) => array_merge(['id' => $r->id], $r->data ?? []))
            ->values();

        return response()->json([
            'role' => $syncedRole,
            'is_member' => $user->isApprovedMember(),
            'user' => [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $syncedRole,
            ],
            'statistics' => [
                'enrollments' => $enrollments->count(),
                'pendingPayments' => $enrollments->filter(fn ($enrollment) => $enrollment->payment?->status === 'pending')->count(),
                'successfulPayments' => $enrollments->filter(fn ($enrollment) => $enrollment->payment?->status === 'paid')->count(),
            ],
            'enrollments' => $enrollments->values(),
            'certificates' => $certificates,
        ]);
    }
}
