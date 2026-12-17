<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    /** Accounts of Computer Center staff need their own permission, so account staff cannot raise their own access. */
    public function manage(User $user, User $account): bool
    {
        if ($account->isDepartmentHead() && ! $user->permitted('admins')) {
            return false;
        }

        return $user->permitted($account->isAdmin() ? 'admins' : 'accounts');
    }

    /** Instructors are listed publicly. A student's photo is for the student, their instructors and the Computer Center. */
    public function viewPhoto(?User $viewer, User $person): bool
    {
        if ($person->isInstructor() && $person->isActive()) {
            return true;
        }
        if (! $viewer?->isActive()) {
            return false;
        }

        return $viewer->is($person) || $viewer->isAdmin() || $person->isAdmin()
            || ($viewer->isInstructor() && $person->enrollments()->whereHas('section', fn ($q) => $q->where('instructor_id', $viewer->id))->exists());
    }
}
