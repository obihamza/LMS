<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\Announcement;
use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\ClassSession;
use App\Models\Course;
use App\Models\Submission;
use App\Models\User;
use App\Services\AcademicRecord;
use App\Services\AttemptClock;
use App\Services\LearningAssistant;
use App\Services\Registrar;
use App\Services\SectionPanels;
use App\Services\StudentStatistics;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** Everything here is scoped to the signed-in student. No route takes a student id. */
class RecordController extends Controller
{
    public function __construct(private AcademicRecord $record, private StudentStatistics $statistics) {}

    public function coursePlan(Request $request, Registrar $registrar)
    {
        $student = $request->user();

        return [
            'department' => $student->studentProfile?->department?->only('id', 'name', 'name_en'),
            'courses' => $registrar->coursePlan($student),
        ];
    }

    public function dashboard(Request $request, SectionPanels $panels, AttemptClock $clock)
    {
        $clock->closeExpired(fn ($q) => $q->where('student_id', $request->user()->id));
        $student = $request->user();
        $sections = $this->statistics->currentSections($student);
        $ids = $sections->pluck('id');
        $next = $panels->nextDeadlines($student, $ids);

        return [
            'term' => AcademicTerm::current()?->only(['name', 'name_en', 'starts_on', 'ends_on']),
            'courses' => $sections->map(fn ($s) => [
                'section_id' => $s->id, 'course' => $s->course->only(['code', 'name', 'name_en', 'description', 'description_en']), 'next_deadline' => $next->get($s->id),
                'instructor' => $s->instructor->only(['id', 'name', 'email']),
                ...$this->record->sectionSummary($s, $student),
            ]),
            'tasks' => $this->taskList($student, $ids)->whereIn('state', ['open', 'draft', 'returned', 'in_progress', 'overdue'])->sortBy('due_at')->take(12)->values(),
            'sessions' => ClassSession::with('section.course:id,code,name,name_en')->whereIn('section_id', $ids)->where('ends_at', '>=', now())->orderBy('starts_at')->take(4)->get(),
            'recent_grades' => Submission::with('assessment:id,title,type,max_score,section_id', 'assessment.section.course:id,code,name,name_en')
                ->where('student_id', $student->id)->whereNotNull('published_at')->latest('published_at')->take(4)->get()
                ->map(fn ($s) => $s->only(['id', 'score', 'published_at']) + ['assessment' => $s->assessment]),
            'announcements' => Announcement::with('section.course:id,code,name,name_en')->where(fn ($q) => $q->whereNull('section_id')->orWhereIn('section_id', $ids))->latest()->take(4)->get(),
            'gpa' => $this->record->transcript($student)['gpa'],
        ];
    }

    public function tasks(Request $request, AttemptClock $clock)
    {
        $clock->closeExpired(fn ($q) => $q->where('student_id', $request->user()->id));
        $ids = $this->statistics->currentSections($request->user())->pluck('id');

        return ['tasks' => $this->taskList($request->user(), $ids)];
    }

    public function statistics(Request $request, LearningAssistant $assistant, AttemptClock $clock)
    {
        $clock->closeExpired(fn ($q) => $q->where('student_id', $request->user()->id));

        return $this->statistics->build($request->user()) + ['review_lessons' => $assistant->lessonsToReview($request->user())];
    }

    public function attendance(Request $request)
    {
        $student = $request->user();
        $sections = $this->statistics->currentSections($student);
        $records = AttendanceRecord::with('classSession')->where('student_id', $student->id)->whereHas('classSession', fn ($q) => $q->whereIn('section_id', $sections->pluck('id')))
            ->get()->sortByDesc('classSession.starts_at')->groupBy('classSession.section_id');

        return [
            'courses' => $sections->map(fn ($s) => [
                'section_id' => $s->id, 'course' => $s->course->only(['code', 'name', 'name_en', 'absence_limit']),
                'summary' => $this->record->attendance($s, $student->id)->get($student->id),
                'records' => $records->get($s->id, collect())->values()->map(fn ($r) => $r->only(['id', 'status', 'excuse_text', 'excuse_status']) + ['starts_at' => $r->classSession->starts_at, 'topic' => $r->classSession->topic]),
            ]),
        ];
    }

    /** Suggests open courses with the reason for each suggestion. */
    public function recommendations(Request $request, LearningAssistant $assistant)
    {
        $student = $request->user()->load('studentProfile.department');
        $taken = $student->enrollments()->where('status', '!=', 'withdrawn')->with('section.course')->get();
        $passed = $taken->filter->passed()->pluck('section.course_id');
        $strong = $taken->where('final_score', '>=', 80)->pluck('section.course_id');

        $courses = Course::with('department')->where('status', 'published')->whereNotIn('id', $taken->pluck('section.course_id'))
            ->where(fn ($q) => $q->whereNull('prerequisite_id')->orWhereIn('prerequisite_id', $passed))->get()
            ->map(function ($course) use ($student, $strong) {
                $own = $student->studentProfile->department;
                $reasons = [];
                $score = 0;
                if ($course->department_id === $own->id) {
                    $reasons[] = 'major';
                    $score += 4;
                } elseif ($course->department->faculty_id === $own->faculty_id) {
                    $reasons[] = 'faculty';
                    $score += 2;
                }
                if ($course->prerequisite_id && $strong->contains($course->prerequisite_id)) {
                    $reasons[] = 'strong_base';
                    $score += 3;
                }

                return $course->only(['id', 'code', 'name', 'name_en', 'credit_hours']) + ['reasons' => $reasons, 'score' => $score];
            });

        $eligible = $courses->where('score', '>', 0)->sortByDesc('score')->values();
        if ($request->isMethod('post')) {
            $goal = $request->validate(['goal' => 'required|string|max:180'])['goal'];
            $eligible = $assistant->rankCourses($student, $eligible, $goal);
        }

        return ['courses' => $eligible->take(4), 'ai' => $assistant->isLive()];
    }

    public function goal(Request $request)
    {
        $data = $request->validate(['target_gpa' => 'nullable|numeric|between:1,4']);
        $request->user()->studentProfile()->update($data);

        return $this->message('saved', $data);
    }

    private function taskList(User $student, Collection $sectionIds): Collection
    {
        $attempts = Submission::where('student_id', $student->id)->orderBy('attempt')->get()->groupBy('assessment_id');

        return Assessment::published()->with('section.course:id,code,name,name_en')->whereIn('section_id', $sectionIds)->orderBy('due_at')->get()
            ->map(function (Assessment $a) use ($attempts) {
                $mine = $attempts->get($a->id, collect());
                $last = $mine->where('status', '!=', 'draft')->last();

                $window = $a->windowFor($mine);

                return ['due_at' => $window['deadline'], 'accepts_late' => $a->isWritten() && $window['open']]
                    + $a->only(['id', 'title', 'type', 'opens_at', 'weight', 'max_score', 'room', 'duration_minutes', 'allow_late', 'late_penalty', 'section_id'])
                    + ['course' => $a->section->course, 'state' => $a->stateFor($mine), 'score' => $last?->published_at ? $last->score : null, 'is_late' => (bool) $last?->is_late];
            });
    }
}
