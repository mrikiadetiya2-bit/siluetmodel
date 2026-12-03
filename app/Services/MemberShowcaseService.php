<?php

namespace App\Services;

use App\Models\Participant;
use App\Models\PortalRecord;
use App\Models\Program;
use App\Models\User;

class MemberShowcaseService
{
    /**
     * Ensure newly paid/verified members appear as Nonaktif drafts in Galeri & Virtual Runway
     * so Admin can manually upload their photos and activate them.
     */
    public function ensureDraftRecordsForMember(User $user, ?Participant $participant = null, ?Program $program = null): void
    {
        $participant ??= $user->participant()->with('preferredProgram')->first();
        $program ??= $participant?->preferredProgram;

        $age = $participant?->age;
        $height = $participant?->height_cm ? ($participant->height_cm . ' cm') : '';
        $audience = $this->resolveAudience($age, $participant?->gender);

        if (! $this->recordExistsForUser('gallery', $user->id)) {
            PortalRecord::create([
                'type' => 'gallery',
                'status' => 'Nonaktif',
                'data' => [
                    'user_id' => $user->id,
                    'participant_id' => $participant?->id,
                    'title' => $user->name,
                    'name' => $user->name,
                    'audience' => $audience,
                    'category' => 'Fashion Show',
                    'age' => $age !== null ? (string) $age : '',
                    'height' => $height,
                    'campaigns' => $program ? [$program->title] : [],
                    'image' => '',
                    'images' => [],
                ],
            ]);
        }

        if (! $this->recordExistsForUser('runway', $user->id)) {
            PortalRecord::create([
                'type' => 'runway',
                'status' => 'Nonaktif',
                'data' => [
                    'user_id' => $user->id,
                    'participant_id' => $participant?->id,
                    'name' => $user->name,
                    'age' => $age !== null ? ($age . ' Tahun') : '',
                    'height' => $height,
                    'experience' => $program ? ('Member ' . $program->title) : 'Member Siluet Model Tala',
                    'image' => '',
                ],
            ]);
        }
    }

    private function recordExistsForUser(string $type, int $userId): bool
    {
        return PortalRecord::query()
            ->where('type', $type)
            ->where('data->user_id', $userId)
            ->exists();
    }

    private function resolveAudience(?int $age, ?string $gender): string
    {
        if ($age !== null && $age < 17) {
            return 'Kids';
        }

        if ($gender === 'Laki-laki') {
            return 'Man';
        }

        return 'Women';
    }
}
