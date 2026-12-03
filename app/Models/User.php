<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password', 'role', 'avatar_path'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ROLES = ['superadmin', 'admin', 'mentor', 'member', 'alumni', 'peserta'];

    public function getAvatarUrlAttribute(): ?string
    {
        if (! $this->avatar_path) {
            return null;
        }

        return '/storage/' . ltrim($this->avatar_path, '/');
    }

    public function hasAnyRole(array $roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function participant(): HasOne
    {
        return $this->hasOne(Participant::class);
    }

    public function mentorProfile(): HasOne
    {
        return $this->hasOne(Mentor::class);
    }

    /**
     * User is officially an approved Member (or Alumni) after registering, paying, and being confirmed by Admin.
     */
    public function isApprovedMember(): bool
    {
        if ($this->hasAnyRole(['member', 'alumni'])) {
            return true;
        }

        if (! $this->hasAnyRole(['peserta'])) {
            return false;
        }

        return Enrollment::query()
            ->whereHas('participant', fn ($q) => $q->where('user_id', $this->id))
            ->whereIn('status', ['confirmed', 'completed'])
            ->whereHas('payment', fn ($q) => $q->where('status', 'paid'))
            ->exists();
    }

    /**
     * Synchronize learner role (peserta -> member -> alumni) based on paid & confirmed/completed enrollments.
     */
    public function syncMembershipRole(): string
    {
        if (! in_array($this->role, ['peserta', 'member', 'alumni'], true)) {
            return (string) $this->role;
        }

        $participant = $this->participant()->first();
        if (! $participant) {
            return (string) $this->role;
        }

        $paidEnrollments = $participant->enrollments()
            ->whereHas('payment', fn ($q) => $q->where('status', 'paid'))
            ->pluck('status');

        $hasCertificate = PortalRecord::query()
            ->where('type', 'certificate')
            ->where('status', 'Aktif')
            ->get()
            ->contains(fn (PortalRecord $r) => strtolower((string) ($r->data['studentEmail'] ?? '')) === strtolower($this->email));

        if ($hasCertificate || $paidEnrollments->contains('completed')) {
            $targetRole = 'alumni';
        } elseif ($paidEnrollments->contains('confirmed')) {
            $targetRole = 'member';
        } else {
            $targetRole = 'peserta';
        }

        if ($this->role !== $targetRole) {
            $this->forceFill(['role' => $targetRole])->save();
        }

        return $targetRole;
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
