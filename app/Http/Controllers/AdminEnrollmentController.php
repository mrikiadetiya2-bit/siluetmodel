<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use App\Services\MemberShowcaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminEnrollmentController extends Controller
{
    public function updateStatus(Request $request, Enrollment $enrollment, MemberShowcaseService $showcase): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(['pending', 'confirmed', 'cancelled', 'completed'])],
        ]);

        $enrollment->update($data);
        $enrollment->load(['participant.user', 'program', 'payment']);
        $enrollment->participant?->user?->syncMembershipRole();

        if (in_array($data['status'], ['confirmed', 'completed'], true)
            && $enrollment->payment?->status === 'paid'
            && $enrollment->participant?->user) {
            $showcase->ensureDraftRecordsForMember(
                $enrollment->participant->user,
                $enrollment->participant,
                $enrollment->program,
            );
        }

        return response()->json($enrollment->fresh()->load(['participant.user', 'program', 'payment']));
    }
}
