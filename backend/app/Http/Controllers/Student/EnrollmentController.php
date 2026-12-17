<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\Section;
use App\Services\PaymentDesk;
use App\Services\Registrar;
use Illuminate\Http\Request;

class EnrollmentController extends Controller
{
    public function store(Request $request, Section $section, Registrar $registrar, PaymentDesk $desk)
    {
        abort_unless($section->course->status === 'published' && $section->term->is_current && $section->term->enrollment_open, 422, __('portal.enrollment_closed'));
        abort_if($desk->owes($request->user(), $section), 422, __('portal.payment_required'));
        $registrar->enroll($request->user(), $section);

        return $this->message('enrolled', [], 201);
    }

    public function destroy(Request $request, Section $section)
    {
        $enrollment = Enrollment::where(['section_id' => $section->id, 'student_id' => $request->user()->id, 'status' => 'enrolled'])->firstOrFail();
        abort_unless($section->term->enrollment_open, 422, __('portal.enrollment_closed'));
        $examGraded = $request->user()->submissions()->whereNotNull('published_at')->whereHas('assessment', fn ($q) => $q->where('section_id', $section->id)->where('type', 'exam'))->exists();
        abort_if($examGraded, 422, __('portal.has_grades'));
        $enrollment->update(['status' => 'withdrawn']);

        return $this->message('withdrawn');
    }

    /** One review per enrolment, sent once. Only the Computer Center can read it. */
    public function review(Request $request, Section $section)
    {
        $this->authorize('learn', $section);
        $data = $request->validate(['course_rating' => 'required|integer|between:1,5', 'instructor_rating' => 'required|integer|between:1,5', 'comment' => 'nullable|string|max:1000']);
        $enrollment = $section->enrollments()->where('student_id', $request->user()->id)->firstOrFail();
        abort_if($enrollment->review()->exists(), 422, __('portal.already_reviewed'));
        $enrollment->review()->create($data);

        return $this->message('review_sent', [], 201);
    }
}
