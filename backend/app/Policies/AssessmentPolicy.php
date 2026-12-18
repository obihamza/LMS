<?php

namespace App\Policies;

use App\Models\Assessment;
use App\Models\User;

class AssessmentPolicy
{
    public function view(User $user, Assessment $assessment): bool
    {
        if ($user->isStudent()) {
            return $assessment->status === 'published' && $user->can('learn', $assessment->section);
        }

        return $user->can('view', $assessment->section);
    }

    public function manage(User $user, Assessment $assessment): bool
    {
        return $user->can('manage', $assessment->section);
    }
}
