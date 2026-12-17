<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\LessonProgress;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Collection;

/** The private statistics page of one student. */
class StudentStatistics
{
    public function __construct(private AcademicRecord $record) {}

    public function currentSections(User $student): Collection
    {
        return Section::with('course', 'term', 'instructor.instructorProfile')
            ->whereHas('enrollments', fn ($q) => $q->where('student_id', $student->id)->where('status', 'enrolled'))->get();
    }

    public function build(User $student): array
    {
        $sections = $this->currentSections($student);
        $assessments = Assessment::published()->whereIn('section_id', $sections->pluck('id'))->orderBy('due_at')->get();
        $submissions = Submission::where('student_id', $student->id)->whereIn('assessment_id', $assessments->pluck('id'))
            ->handedIn()->orderBy('score')->get();
        $graded = $submissions->whereNotNull('published_at')->whereNotNull('score')->keyBy('assessment_id');

        $courses = $sections->map(fn (Section $section) => [
            'section_id' => $section->id,
            'course' => $section->course->only(['id', 'code', 'name', 'name_en', 'credit_hours']),
            ...$this->record->sectionSummary($section, $student),
            'assessments' => $assessments->where('section_id', $section->id)->values()->map(fn ($a) => [
                ...$a->only(['id', 'title', 'type', 'weight', 'max_score', 'due_at']),
                'score' => $graded->get($a->id)?->score,
            ]),
            'grade_scale' => $section->course->grade_scale,
            'class' => $this->classComparison($section, $student),
        ]);

        return [
            'transcript' => $this->record->transcript($student),
            'target_gpa' => $student->studentProfile?->target_gpa,
            'courses' => $courses,
            'by_type' => $this->byType($assessments, $graded),
            'timeline' => $graded->sortBy(fn ($s) => $assessments->firstWhere('id', $s->assessment_id)->due_at)->values()->map(function ($s) use ($assessments, $sections) {
                $a = $assessments->firstWhere('id', $s->assessment_id);

                return ['date' => $a->due_at, 'title' => $a->title, 'code' => $sections->firstWhere('id', $a->section_id)->course->code, 'percent' => round($s->score / $a->max_score * 100)];
            }),
            'submissions' => $this->submissionCounts($assessments, $submissions),
            'activity' => $this->weeklyActivity($student),
            'badges' => $this->badges($courses, $submissions, $student),
        ];
    }

    private function byType(Collection $assessments, Collection $graded): Collection
    {
        return $assessments->groupBy('type')->map(function ($group, $type) use ($graded) {
            $scores = $group->filter(fn ($a) => $graded->has($a->id))->map(fn ($a) => $graded[$a->id]->score / $a->max_score * 100);

            return ['type' => $type, 'average' => $scores->isEmpty() ? null : round($scores->avg(), 1), 'count' => $scores->count()];
        })->values()->filter(fn ($row) => $row['count'] > 0)->values();
    }

    private function submissionCounts(Collection $assessments, Collection $submissions): array
    {
        $work = $assessments->where('type', '!=', 'exam');
        $latest = $submissions->whereIn('assessment_id', $work->pluck('id'))->sortBy('attempt')->keyBy('assessment_id');

        return [
            'on_time' => $latest->where('is_late', false)->count(),
            'late' => $latest->where('is_late', true)->count(),
            'missing' => $this->record->missing($work, $latest->keys())->count(),
            'upcoming' => $work->filter(fn ($a) => $a->due_at->isFuture() && ! $latest->has($a->id))->count(),
            'awaiting_grade' => $latest->whereNull('published_at')->count(),
        ];
    }

    /** Eight weeks of completed lessons and study minutes, empty weeks included. */
    private function weeklyActivity(User $student): array
    {
        $from = now()->startOfWeek(0)->subWeeks(7);
        $rows = LessonProgress::where('student_id', $student->id)->where('updated_at', '>=', $from)->get(['seconds_spent', 'completed_at', 'updated_at']);

        return collect(range(0, 7))->map(function ($i) use ($from, $rows) {
            $start = $from->copy()->addWeeks($i);
            $week = $rows->filter(fn ($r) => $r->updated_at >= $start && $r->updated_at < $start->copy()->addWeek());

            return ['week' => $start->toDateString(), 'lessons' => $week->whereNotNull('completed_at')->count(), 'minutes' => (int) round($week->sum('seconds_spent') / 60)];
        })->all();
    }

    /** Class figures stay hidden until enough other students have results, and never include names. */
    private function classComparison(Section $section, User $student): ?array
    {
        $assessments = $section->assessments()->published()->get();
        $grades = $this->record->bestGrades($section)->except($student->id)
            ->map(fn ($g) => $this->record->currentGrade($assessments, $g))->filter(fn ($g) => $g !== null)->sort()->values();

        if ($grades->count() < AcademicRecord::MIN_CLASS_SAMPLE) {
            return null;
        }

        return [
            'count' => $grades->count(), 'average' => round($grades->avg(), 1),
            'q1' => $grades[(int) floor(($grades->count() - 1) * 0.25)], 'median' => round($grades->median(), 1),
            'q3' => $grades[(int) floor(($grades->count() - 1) * 0.75)],
        ];
    }

    /** Badges describe personal habits. There is no ranking between students. */
    private function badges(Collection $courses, Collection $submissions, User $student): array
    {
        $lessons = LessonProgress::where('student_id', $student->id)->whereNotNull('completed_at')->count();
        $onTime = $submissions->where('is_late', false)->count();
        $attendance = $courses->pluck('attendance.rate')->filter();

        return [
            ['code' => 'punctual', 'earned' => $onTime >= 10, 'value' => $onTime, 'goal' => 10],
            ['code' => 'reader', 'earned' => $lessons >= 25, 'value' => $lessons, 'goal' => 25],
            ['code' => 'present', 'earned' => $attendance->isNotEmpty() && $attendance->min() >= 90, 'value' => (int) round($attendance->min() ?? 0), 'goal' => 90],
            ['code' => 'steady', 'earned' => $courses->isNotEmpty() && $courses->every(fn ($c) => $c['missing'] === []), 'value' => $courses->filter(fn ($c) => $c['missing'] === [])->count(), 'goal' => $courses->count()],
        ];
    }
}
