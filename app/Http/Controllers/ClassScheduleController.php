<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\ClassSchedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ClassScheduleController extends Controller
{
    public function index(Request $request)
    {
        $query = ClassSchedule::with(['program:id,title', 'mentor:id,name,user_id'])
            ->withCount('attendances')
            ->orderBy('starts_at');

        $user = $request->user();

        // On /api/schedules (non-management endpoint), scope per mentor/learner
        if (! $request->is('api/admin/*')) {
            if ($user->role === 'mentor') {
                $query->whereHas('mentor', fn ($q) => $q->where('user_id', $user->id));
            } elseif (in_array($user->role, ['peserta', 'member', 'alumni'], true)) {
                $query->whereHas(
                    'program.enrollments',
                    fn ($q) => $q->whereHas('participant', fn ($p) => $p->where('user_id', $user->id))
                        ->whereIn('status', ['confirmed', 'completed', 'active'])
                        ->whereHas('payment', fn ($pay) => $pay->where('status', 'paid'))
                );
            }
        }

        return $query->paginate(50);
    }

    /**
     * Dedicated endpoint for approved Members & Alumni to view their class schedules.
     */
    public function memberSchedules(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user && $user->isApprovedMember(),
            403,
            'Akses jadwal kelas hanya tersedia bagi Member resmi yang telah mendaftar, membayar, dan disetujui Admin.'
        );

        $role = $user->syncMembershipRole();
        $participant = $user->participant()->first();

        $enrollments = $participant
            ? $participant->enrollments()
                ->with(['program:id,title,category,duration,image', 'payment'])
                ->whereIn('status', ['confirmed', 'completed'])
                ->whereHas('payment', fn ($q) => $q->where('status', 'paid'))
                ->latest()
                ->get()
            : collect();

        $programIds = $enrollments->pluck('program_id')->unique()->values();

        $schedules = $programIds->isEmpty()
            ? collect()
            : ClassSchedule::query()
                ->with(['program:id,title,category,duration,image', 'mentor:id,name,title,photo_path'])
                ->whereIn('program_id', $programIds)
                ->orderBy('starts_at')
                ->get();

        $attendanceMap = ($participant && $schedules->isNotEmpty())
            ? Attendance::query()
                ->where('participant_id', $participant->id)
                ->whereIn('class_schedule_id', $schedules->pluck('id'))
                ->pluck('status', 'class_schedule_id')
            : collect();

        $formattedSchedules = $schedules->map(fn (ClassSchedule $s) => [
            'id' => $s->id,
            'program_id' => $s->program_id,
            'program' => $s->program,
            'mentor' => $s->mentor,
            'starts_at' => $s->starts_at?->toIso8601String() ?? (string) $s->starts_at,
            'ends_at' => $s->ends_at?->toIso8601String() ?? (string) $s->ends_at,
            'location' => $s->location,
            'capacity' => $s->capacity,
            'status' => $s->status,
            'my_attendance' => $attendanceMap[$s->id] ?? null,
        ])->values();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $role,
            ],
            'programs' => $enrollments->map(fn ($e) => [
                'enrollment_id' => $e->id,
                'enrollment_status' => $e->status,
                'program_id' => $e->program_id,
                'title' => $e->program?->title ?: 'Program Kelas',
                'category' => $e->program?->category ?: '',
                'duration' => $e->program?->duration ?: '',
            ])->values(),
            'schedules' => $formattedSchedules,
        ]);
    }

    public function store(Request $request)
    {
        abort_unless(in_array($request->user()->role, ['admin', 'superadmin', 'mentor'], true), 403);
        return response()->json(ClassSchedule::create($this->validated($request)), 201);
    }

    public function update(Request $request, ClassSchedule $schedule)
    {
        abort_unless(in_array($request->user()->role, ['admin', 'superadmin', 'mentor'], true), 403);
        $schedule->update($this->validated($request, true, $schedule));
        return response()->json($schedule->fresh()->load(['program:id,title', 'mentor:id,name,user_id']));
    }

    public function destroy(Request $request, ClassSchedule $schedule)
    {
        abort_unless(in_array($request->user()->role, ['admin', 'superadmin', 'mentor'], true), 403);
        if ($schedule->attendances()->exists()) {
            $schedule->update(['status' => 'cancelled']);
            return response()->json(['message' => 'Jadwal dibatalkan karena sudah ada riwayat kehadiran.', 'schedule' => $schedule->refresh()]);
        }
        $schedule->delete();
        return response()->json(['message' => 'Jadwal berhasil dihapus.']);
    }

    private function validated(Request $request, bool $partial = false, ?ClassSchedule $current = null): array
    {
        $rules = [
            'program_id' => [$partial ? 'sometimes' : 'required', 'integer', 'exists:programs,id'],
            'mentor_id' => [$partial ? 'sometimes' : 'required', 'integer', Rule::exists('mentors', 'id')->where('active', true)],
            'starts_at' => [$partial ? 'sometimes' : 'required', 'date'],
            'ends_at' => [$partial ? 'sometimes' : 'required', 'date', 'after:starts_at'],
            'location' => [$partial ? 'sometimes' : 'required', 'string', 'max:255'],
            'capacity' => [$partial ? 'sometimes' : 'required', 'integer', 'min:1', 'max:1000'],
            'status' => ['sometimes', Rule::in(['scheduled', 'completed', 'cancelled'])],
        ];
        $data = $request->validate($rules);
        $start = $data['starts_at'] ?? $current?->starts_at;
        $end = $data['ends_at'] ?? $current?->ends_at;
        $mentorId = $data['mentor_id'] ?? $current?->mentor_id;
        if ($start && $end && ClassSchedule::where('mentor_id', $mentorId)->where('id', '!=', $current?->id ?? 0)->where('status', '!=', 'cancelled')->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists()) {
            abort(response()->json(['message' => 'Mentor sudah memiliki jadwal pada waktu tersebut.', 'errors' => ['starts_at' => ['Jadwal mentor bentrok.']]], 422));
        }
        return $data;
    }
}
