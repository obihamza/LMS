<?php

namespace App\Http\Controllers;

use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Section;
use App\Models\Submission;
use App\Services\AcademicRecord;
use App\Services\SectionPanels;
use App\Services\StudentStatistics;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** The shared course room, shaped by what each role may see. */
class SectionController extends Controller
{
    public function __construct(private AcademicRecord $record) {}

    public function index(Request $request, StudentStatistics $statistics, SectionPanels $panels)
    {
        $user = $request->user();
        if ($user->isStudent()) {
            $completed = $user->enrollments()->where('status', 'completed')->with('section.course', 'section.term', 'section.instructor:id,name', 'review')->get();

            $current = $statistics->currentSections($user);
            $next = $panels->nextDeadlines($user, $current->pluck('id'));

            return [
                'current' => $current->map(fn ($s) => $this->card($s) + ['description' => $s->course->description, 'next_deadline' => $next->get($s->id), 'summary' => $this->record->sectionSummary($s, $user)]),
                'completed' => $completed->sortByDesc('section.term.starts_on')->values()->map(fn ($e) => $this->card($e->section) + [
                    'final_score' => $e->final_score, 'letter' => $e->section->course->band($e->final_score ?? 0)['letter'], 'reviewed' => $e->review !== null,
                ]),
            ];
        }
        abort_unless($user->isInstructor(), 403, __('portal.forbidden'));

        $sections = Section::with('course.department', 'term', 'instructor:id,name')->where('instructor_id', $user->id)
            ->withCount(['enrollments as students_count' => fn ($q) => $q->where('status', '!=', 'withdrawn')])->get()
            ->sortByDesc('term.starts_on')->values();
        $extra = $panels->teaching($sections);

        return ['current' => $sections->map(fn ($s) => $this->card($s) + ['students_count' => $s->students_count] + $extra[$s->id])];
    }

    public function show(Request $request, Section $section)
    {
        $this->authorize('view', $section);
        $user = $request->user();
        $section->load('course.department', 'term', 'instructor.instructorProfile', 'modules.lessons', 'announcements.author:id,name');
        $assessments = $section->assessments()->when($user->isStudent(), fn ($q) => $q->published())->withCount('questions')->get();
        $data = $this->card($section) + [
            'description' => $section->course->description,
            'instructor_contact' => ['email' => $section->instructor->email, ...($section->instructor->instructorProfile?->only(['office', 'office_hours', 'rank']) ?? [])],
            'modules' => $section->modules,
            'announcements' => $section->announcements,
            'can_manage' => $user->can('manage', $section),
        ];

        if ($user->isStudent()) {
            $enrollment = $section->enrollments()->where('student_id', $user->id)->first();
            $attempts = Submission::where('student_id', $user->id)->whereIn('assessment_id', $assessments->pluck('id'))->orderBy('attempt')->get()->groupBy('assessment_id');

            return $data + [
                'summary' => $this->record->sectionSummary($section, $user),
                'completed_lessons' => LessonProgress::where('student_id', $user->id)->whereNotNull('completed_at')->whereIn('lesson_id', $section->lessons()->select('lessons.id'))->pluck('lesson_id'),
                'assessments' => $assessments->map(fn ($a) => ['due_at' => $a->windowFor($mine = $attempts->get($a->id, collect()))['deadline'], 'state' => $a->stateFor($mine), 'score' => $mine->whereNotNull('published_at')->last()?->score] + $a->toArray()),
                'enrollment' => $enrollment->only(['status', 'final_score']) + ['reviewed' => $enrollment->review()->exists()],
            ];
        }

        $waiting = Submission::whereIn('assessment_id', $assessments->pluck('id'))->where('status', 'submitted')->selectRaw('assessment_id, count(*) as total')->groupBy('assessment_id')->pluck('total', 'assessment_id');

        return $data + ['assessments' => $assessments->map(fn ($a) => $a->toArray() + ['waiting' => $waiting[$a->id] ?? 0])];
    }

    public function lesson(Request $request, Lesson $lesson)
    {
        $section = $lesson->module->section;
        $this->authorize('view', $section);
        $user = $request->user();
        $order = $section->modules()->with('lessons:id,module_id,title,type,position,duration_minutes')->get();
        $ids = $order->flatMap->lessons->pluck('id');
        $at = $ids->search($lesson->id);

        return [
            'lesson' => $lesson->toArray(),
            'section' => $this->card($section->load('course', 'term', 'instructor')),
            'modules' => $order,
            'previous' => $ids[$at - 1] ?? null,
            'next' => $ids[$at + 1] ?? null,
            'progress' => $user->isStudent() ? LessonProgress::where(['lesson_id' => $lesson->id, 'student_id' => $user->id])->first() : null,
            'completed_lessons' => $user->isStudent() ? LessonProgress::where('student_id', $user->id)->whereNotNull('completed_at')->whereIn('lesson_id', $ids)->pluck('lesson_id') : [],
        ];
    }

    public function lessonFile(Request $request, Lesson $lesson)
    {
        $this->authorize('view', $lesson->module->section);
        abort_unless($lesson->file_path && Storage::exists($lesson->file_path), 404);

        return $lesson->type === 'video'
            ? response()->file(Storage::path($lesson->file_path))
            : Storage::download($lesson->file_path, $lesson->file_name);
    }

    private function card(Section $section): array
    {
        return [
            ...$section->only(['id', 'number', 'capacity', 'status']),
            'course' => $section->course->only(['id', 'code', 'name', 'name_en', 'credit_hours', 'description_en']),
            'term' => $section->term->only(['id', 'name', 'name_en', 'is_current']),
            'instructor' => $section->instructor->only(['id', 'name']),
        ];
    }
}
