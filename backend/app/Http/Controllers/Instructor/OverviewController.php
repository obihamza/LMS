<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\AuditLog;
use App\Models\ClassSession;
use App\Models\Course;
use App\Models\Review;
use App\Models\Section;
use App\Models\Submission;
use App\Services\AttemptClock;
use App\Services\SectionAnalytics;
use App\Services\SectionPanels;
use App\Services\WaitingList;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OverviewController extends Controller
{
    public function dashboard(Request $request, SectionAnalytics $analytics, SectionPanels $panels, WaitingList $waiting, AttemptClock $clock)
    {
        $clock->closeExpired(fn ($q) => $q->whereHas('assessment.section', fn ($q) => $q->where('instructor_id', $request->user()->id)));
        $instructor = $request->user();
        $sections = Section::with('course.department', 'term')->where('instructor_id', $request->user()->id)->whereHas('term', fn ($q) => $q->where('is_current', true))->get();
        $ids = $sections->pluck('id');
        // Pool all terms for the same course and teacher. Never send individual scores or comments.
        $feedback = Review::join('enrollments', 'enrollments.id', '=', 'reviews.enrollment_id')
            ->join('sections', 'sections.id', '=', 'enrollments.section_id')
            ->where('sections.instructor_id', $instructor->id)
            ->whereIn('sections.course_id', $sections->pluck('course_id'))
            ->groupBy('sections.course_id')
            ->selectRaw('sections.course_id, count(*) as total, count(distinct enrollments.student_id) as respondents, avg(course_rating) as mean')
            ->get()->keyBy('course_id');
        $extra = $panels->teaching($sections);
        $attention = $sections->flatMap(fn ($s) => $analytics->students($s)->where('risk.level', 'high')->map(fn ($r) => [
            'id' => $r['id'], 'name' => $r['name'], 'photo' => $r['photo'], 'risk' => $r['risk'], 'section_id' => $s->id, 'course' => $s->course->only(['code', 'name', 'name_en']),
        ]));
        $contact = $waiting->lastContact($instructor, $attention->pluck('id'));

        return [
            'sections' => $sections->map(function ($s) use ($analytics, $extra, $feedback) {
                $students = $analytics->students($s);
                $summary = $feedback->get($s->course_id);

                return [
                    ...$s->only(['id', 'number']), 'course' => $s->course->only(['code', 'name', 'name_en']), 'term' => $s->term->only(['name', 'name_en']), 'students_count' => $students->count(), ...$extra[$s->id],
                    'average' => $students->whereNotNull('grade')->avg('grade') ? round($students->whereNotNull('grade')->avg('grade'), 1) : null,
                    'attendance' => round($students->pluck('attendance.rate')->filter()->avg() ?? 0, 1),
                    'progress' => round($students->avg('progress') ?? 0),
                    'course_feedback' => [
                        'count' => (int) ($summary?->total ?? 0),
                        'average' => $summary?->respondents >= 3 ? round($summary->mean, 1) : null,
                    ],
                    'attention' => $students->where('risk.level', 'high')->count(),
                ];
            }),
            // Those nobody has written to come first.
            'attention' => $attention->map(fn ($r) => $r + ['last_contact' => $contact->get($r['id'])])
                ->sortBy([fn ($a, $b) => ($a['last_contact']?->timestamp ?? 0) <=> ($b['last_contact']?->timestamp ?? 0), fn ($a, $b) => count($b['risk']['reasons']) <=> count($a['risk']['reasons'])])->take(6)->values(),
            'waiting' => $waiting->build($instructor),
            'unpublished' => $waiting->unpublished($instructor),
            'sessions' => ClassSession::with('section.course:id,code,name,name_en')->withCount('records')->whereIn('section_id', $ids)->where('ends_at', '>=', now())->orderBy('starts_at')->take(4)->get(),
            'unrecorded' => ClassSession::with('section.course:id,code,name,name_en')->whereIn('section_id', $ids)->where('starts_at', '<', now())->doesntHave('records')->latest('starts_at')->take(3)->get(),
            'deadlines' => Assessment::published()->with('section.course:id,code,name,name_en')->whereIn('section_id', $ids)->where('due_at', '>=', now())->orderBy('due_at')->take(5)->get(),
        ];
    }

    public function grading(Request $request, WaitingList $waiting, AttemptClock $clock)
    {
        $clock->closeExpired(fn ($q) => $q->whereHas('assessment.section', fn ($q) => $q->where('instructor_id', $request->user()->id)));

        return ['unpublished' => $waiting->unpublished($request->user()), 'submissions' => Submission::with('student:id,name,photo_path', 'assessment:id,title,type,section_id,due_at', 'assessment.section.course:id,code,name,name_en')
            ->where('status', 'submitted')->whereHas('assessment.section', fn ($q) => $q->where('instructor_id', $request->user()->id))->oldest('submitted_at')->oldest('id')->take(300)->get()
            ->map(fn ($s) => $s->only(['id', 'attempt', 'submitted_at', 'is_late', 'file_name']) + ['student' => $s->student->only(['id', 'name', 'photo']), 'assessment' => $s->assessment])];
    }

    public function courses(Request $request)
    {
        return ['courses' => Course::with('department:id,name,name_en', 'prerequisite:id,code,name,name_en')->where('created_by', $request->user()->id)->latest('id')->get()];
    }

    /** An instructor proposes a course. A department head or the Computer Center can publish it. */
    public function saveCourse(Request $request, ?Course $course = null)
    {
        $course = $course?->exists ? $course : new Course(['created_by' => $request->user()->id, 'department_id' => $request->user()->instructorProfile->department_id]);
        abort_unless($course->created_by === $request->user()->id && in_array($course->status ?? 'draft', ['draft', 'pending']), 403, __('portal.forbidden'));
        $course->fill($request->validate([
            'code' => ['required', 'string', 'max:20', Rule::unique('courses')->ignore($course->id)], 'name' => 'required|string|max:150', 'name_en' => 'required|string|max:150',
            'description' => 'required|string|max:3000', 'description_en' => 'nullable|string|max:3000', 'credit_hours' => 'required|integer|between:1,6', 'prerequisite_id' => 'nullable|exists:courses,id', 'status' => 'required|in:draft,pending',
        ]))->save();
        AuditLog::record('course.proposed', $course, null, $course->only(['code', 'status']));

        return $this->message('saved', ['course' => $course]);
    }
}
