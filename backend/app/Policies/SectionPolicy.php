<?php

namespace App\Policies;

use App\Models\Section;
use App\Models\User;

class SectionPolicy
{
    public function view(User $user, Section $section): bool
    {
        return $user->permitted('courses', 'enrollment') || $this->manage($user, $section) || $this->learn($user, $section);
    }

    /** Teaching actions belong to the assigned instructor alone. */
    public function manage(User $user, Section $section): bool
    {
        return $user->isInstructor() && $section->instructor_id === $user->id;
    }

    public function learn(User $user, Section $section): bool
    {
        return $user->isStudent()
            && $section->enrollments()->where('student_id', $user->id)->where('status', '!=', 'withdrawn')->exists();
    }

    /** Work can only be handed in while the enrolment is running. */
    public function participate(User $user, Section $section): bool
    {
        return $user->isStudent()
            && $section->enrollments()->where('student_id', $user->id)->where('status', 'enrolled')->exists();
    }
}
