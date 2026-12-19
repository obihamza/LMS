<?php

namespace App\Services;

use App\Models\AcademicTerm;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Enrolment rules shared by students and the Computer Center. */
class Registrar
{
    public function enroll(User $student, Section $section): Enrollment
    {
        return DB::transaction(function () use ($student, $section) {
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

    /** Read-only preview. Enrolment still checks the chosen section under lock. */
    public function coursePlan(User $student): Collection
    {
        $term = AcademicTerm::current();
        $history = Enrollment::where('student_id', $student->id)
            ->whereIn('status', ['enrolled', 'completed'])->with('section.course')->get();
        $enrolled = $history->where('status', 'enrolled')->keyBy('section.course_id');
        $passed = $history->filter->passed()->keyBy('section.course_id');
        $held = $this->reservations($student)->selectRaw('section_id, count(distinct student_id) as seats')
            ->groupBy('section_id')->pluck('seats', 'section_id');
        $sections = Section::where('academic_term_id', $term?->id)
            ->withCount(['enrollments' => fn ($q) => $q->where('status', 'enrolled')])
            ->get()->groupBy('course_id');

        return Course::where('status', 'published')->orderBy('code')->get()->map(
            function ($course) use ($term, $enrolled, $passed, $held, $sections) {
                $offered = $sections->get($course->id, collect());
                $open = $offered->where('status', 'open');
                $state = match (true) {
                    $enrolled->has($course->id) => 'enrolled',
                    $passed->has($course->id) => 'passed',
                    $offered->isEmpty() => 'not_offered',
                    ! $term?->enrollment_open || $open->isEmpty() => 'closed',
                    $course->prerequisite_id && ! $passed->has($course->prerequisite_id) => 'prerequisite',
                    $open->contains(fn ($s) => $s->enrollments_count + $held->get($s->id, 0) < $s->capacity) => 'available',
                    default => 'full',
                };

                return $course->only('id', 'code', 'name', 'name_en', 'department_id', 'prerequisite_id', 'credit_hours') + [
                    'state' => $state,
                    'section_id' => $enrolled->get($course->id)?->section_id,
                ];
            }
        );
    }

    /** Seats kept for other students while their payment page is open. */
    private function reservations(User $student)
    {
        return Payment::where('student_id', '!=', $student->id)->where('status', 'pending')->where('expires_at', '>', now());
    }

    private function held(User $student, Section $section): int
    {
        return $this->reservations($student)->where('section_id', $section->id)->distinct()->count('student_id');
    }
}
