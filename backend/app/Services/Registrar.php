<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Enrolment rules shared by students and the Computer Center. */
class Registrar
{
    public function enroll(User $student, Section $section): Enrollment
    {
        return DB::transaction(function () use ($student, $section) {
            abort_unless($student->isStudent() && $student->isActive(), 422, __('portal.inactive'));
            $this->check($student, $section);

            return Enrollment::updateOrCreate(['student_id' => $student->id, 'section_id' => $section->id], ['status' => 'enrolled']);
        });
    }

    /** Refuses with the reason when the student may not join. Call it inside a transaction. */
    public function check(User $student, Section $section): void
    {
        // Lock the section so two requests cannot take the last seat.
        $section = Section::lockForUpdate()->with('course.prerequisite')->findOrFail($section->id);
        $same = Enrollment::where('student_id', $student->id)->whereHas('section', fn ($q) => $q->where('course_id', $section->course_id))->with('section.course')->get();

        abort_unless($section->status === 'open', 422, __('portal.enrollment_closed'));
        abort_if($same->contains('status', 'enrolled'), 422, __('portal.already_enrolled'));
        abort_if($same->contains->passed(), 422, __('portal.already_passed'));
        abort_if($section->enrollments()->where('status', 'enrolled')->count() + $this->held($student, $section) >= $section->capacity, 422, __('portal.section_full'));

        if ($needed = $section->course->prerequisite) {
            $passed = Enrollment::where('student_id', $student->id)->where('status', 'completed')->with('section.course')
                ->whereHas('section', fn ($q) => $q->where('course_id', $needed->id))->get()->contains->passed();
            abort_unless($passed, 422, __('portal.prerequisite', ['course' => app()->getLocale() === 'en' ? $needed->name_en : $needed->name]));
        }
    }

    /** Seats kept for other students while their payment page is open. */
    private function held(User $student, Section $section): int
    {
        return Payment::where('section_id', $section->id)->where('student_id', '!=', $student->id)->where('status', 'pending')->where('expires_at', '>', now())->distinct()->count('student_id');
    }
}
