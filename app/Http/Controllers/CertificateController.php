<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use App\Models\Participant;
use App\Models\PortalRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CertificateController extends Controller
{
    /**
     * List issued certificates and eligible paid enrollments (accessible to Mentor & Admin).
     */
    public function index(): JsonResponse
    {
        $certRecords = PortalRecord::query()
            ->where('type', 'certificate')
            ->latest()
            ->get();

        $students = Participant::query()
            ->with([
                'user:id,name,email,role',
                'enrollments' => fn ($q) => $q->with(['program:id,title', 'payment'])->latest(),
            ])
            ->latest()
            ->get();

        $eligibles = [];
        foreach ($students as $student) {
            foreach ($student->enrollments as $enrollment) {
                if (in_array($enrollment->status, ['confirmed', 'completed'], true) && $enrollment->payment?->status === 'paid') {
                    $eligibles[] = [
                        'enrollmentId' => $enrollment->id,
                        'studentName' => $student->user?->name ?: 'Peserta',
                        'studentEmail' => $student->user?->email ?: '',
                        'program' => $enrollment->program?->title ?: 'Program',
                        'enrolledAt' => $enrollment->enrolled_at,
                        'participantId' => $student->id,
                    ];
                }
            }
        }

        return response()->json([
            'certificates' => $certRecords->map(fn (PortalRecord $r) => array_merge(['id' => $r->id], $r->data ?? []))->values(),
            'eligibles' => $eligibles,
        ]);
    }

    /**
     * Issue a new certificate and automatically promote student to Alumni.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enrollmentId' => ['required', 'integer', 'exists:enrollments,id'],
            'grade' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $enrollment = Enrollment::with(['participant.user', 'program', 'payment'])->findOrFail($validated['enrollmentId']);

        if ($enrollment->payment?->status !== 'paid' || ! in_array($enrollment->status, ['confirmed', 'completed'], true)) {
            return response()->json([
                'message' => 'Peserta belum memenuhi syarat kelulusan dan pelunasan pembayaran.',
            ], 422);
        }

        $certNo = 'SMT-' . now()->year . '-' . str_pad((string) $enrollment->id, 4, '0', STR_PAD_LEFT);
        $today = now()->translatedFormat('d F Y');

        $record = DB::transaction(function () use ($enrollment, $validated, $certNo, $today) {
            $certRecord = PortalRecord::create([
                'type' => 'certificate',
                'status' => 'Aktif',
                'data' => [
                    'certNo' => $certNo,
                    'studentName' => $enrollment->participant?->user?->name ?: 'Peserta',
                    'studentEmail' => $enrollment->participant?->user?->email ?: '',
                    'program' => $enrollment->program?->title ?: 'Program',
                    'grade' => $validated['grade'],
                    'notes' => $validated['notes'] ?? '',
                    'graduationDate' => $today,
                    'enrollmentId' => $enrollment->id,
                    'issuedBy' => request()->user()?->name ?: 'Instruktur Siluet Tala',
                ],
            ]);

            $enrollment->update(['status' => 'completed']);
            $enrollment->participant?->user?->syncMembershipRole();

            return $certRecord;
        });

        return response()->json(array_merge(['id' => $record->id], $record->data ?? []), 201);
    }

    /**
     * Revoke an issued certificate.
     */
    public function destroy(PortalRecord $certificate): JsonResponse
    {
        abort_unless($certificate->type === 'certificate', 404);

        $enrollmentId = $certificate->data['enrollmentId'] ?? null;
        $certificate->delete();

        if ($enrollmentId) {
            $enrollment = Enrollment::with('participant.user')->find($enrollmentId);
            if ($enrollment && $enrollment->status === 'completed') {
                $enrollment->update(['status' => 'confirmed']);
            }
            $enrollment?->participant?->user?->syncMembershipRole();
        }

        return response()->json(['message' => 'Sertifikat berhasil dicabut.']);
    }
}
