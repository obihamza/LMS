<?php

namespace App\Policies;

use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function view(User $user, Submission $submission): bool
    {
        return $submission->student_id === $user->id || $this->grade($user, $submission);
    }

    /** A draft belongs to the student alone until it is handed in. */
    public function grade(User $user, Submission $submission): bool
    {
        return $submission->status !== 'draft' && $user->can('manage', $submission->assessment->section);
    }
}
