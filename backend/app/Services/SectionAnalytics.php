<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\ClassSession;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Review;
use App\Models\Section;
use App\Models\Submission;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Class-level figures for the instructor who teaches the section. */
class SectionAnalytics
{
    /** Demographic totals are withheld when any group is smaller than this. */
    public const MIN_GROUP = 5;

    private array $cache = [];

    public function __construct(private AcademicRecord $record) {}

    /** @return Collection<int, array> one row per enrolled student */
    public function students(Section $section): Collection
    {
        if (! isset($this->cache[$section->id])) {
            $this->prepare($section->newCollection([$section]));
        }

        return $this->cache[$section->id];
    }

    /** Reads any number of sections with the same few queries, so a report does not slow down as the term grows. */
    public function prepare(EloquentCollection $sections): void
    {
        $ids = $sections->modelKeys();
        $sections->loadMissing('course');
        $published = Assessment::published()->whereIn('section_id', $ids)->get()->groupBy('section_id');
        $work = Submission::whereIn('assessment_id', $published->flatten()->pluck('id'))->get(['id', 'assessment_id', 'student_id', 'status', 'score', 'published_at'])->groupBy('assessment_id');
        $handedIn = Submission::whereIn('assessment_id', $published->flatten()->pluck('id'))->handedIn()->toBase()->get(['student_id', 'assessment_id'])->groupBy('student_id');
        $planned = ClassSession::whereIn('section_id', $ids)->selectRaw('section_id, count(*) as total')->groupBy('section_id')->pluck('total', 'section_id');
        $counts = AttendanceRecord::join('class_sessions', 'class_sessions.id', '=', 'attendance_records.class_session_id')->whereIn('class_sessions.section_id', $ids)
            ->selectRaw('section_id, student_id, attendance_records.status as status, count(*) as total')->groupBy('section_id', 'student_id', 'attendance_records.status')->toBase()->get()->groupBy(['section_id', 'student_id']);
        $totals = Lesson::join('modules', 'modules.id', '=', 'lessons.module_id')->whereIn('section_id', $ids)->selectRaw('section_id, count(*) as total')->groupBy('section_id')->pluck('total', 'section_id');
        $done = LessonProgress::join('lessons', 'lessons.id', '=', 'lesson_progress.lesson_id')->join('modules', 'modules.id', '=', 'lessons.module_id')->whereIn('section_id', $ids)->whereNotNull('completed_at')
            ->selectRaw('section_id, student_id, count(*) as total')->groupBy('section_id', 'student_id')->toBase()->get()->groupBy('section_id')->map->pluck('total', 'student_id');
        $people = Section::with(['students' => fn ($q) => $q->with('studentProfile')->orderBy('name')])->findMany($ids)->keyBy('id');

        foreach ($sections as $section) {
            $assessments = $published->get($section->id, collect());
            $grades = $assessments->flatMap(fn ($a) => $work->get($a->id, []))->filter(fn ($s) => $s->published_at && $s->score !== null)->sortBy('score')->groupBy('student_id')->map->keyBy('assessment_id');
            $meetings = (int) $planned->get($section->id, 0);
            $allowed = (int) floor($meetings * $section->course->absence_limit / 100);
            $this->cache[$section->id] = $people[$section->id]->students->map(function ($s) use ($section, $assessments, $grades, $counts, $meetings, $allowed, $done, $totals, $handedIn) {
                $rows = $counts->get($section->id)?->get($s->id);
                $attendance = $rows ? $this->record->attendanceSummary($rows->pluck('total', 'status'), $meetings, $allowed) : null;
                $grade = $this->record->currentGrade($assessments, $grades->get($s->id));
                $missing = $this->record->missing($assessments, $handedIn->get($s->id, collect())->pluck('assessment_id'))->count();
                $completed = $done->get($section->id)?->get($s->id) ?? 0;

                return $s->only(['id', 'name', 'email', 'photo']) + [
                    'student_number' => $s->studentProfile?->student_number, 'grade' => $grade, 'letter' => $grade !== null ? $section->course->band($grade)['letter'] : null,
                    'attendance' => $attendance, 'progress' => $completed ? round($completed / $totals[$section->id] * 100) : 0, 'missing' => $missing,
                    'final_score' => $s->pivot->final_score, 'risk' => $this->record->risk($grade, $attendance, $missing),
                ];
            });
        }
    }

    /** Average course rating per "instructor-course". For Computer Center reports only. */
    public function ratings(): Collection
    {
        return Review::join('enrollments', 'enrollments.id', '=', 'reviews.enrollment_id')->join('sections', 'sections.id', '=', 'enrollments.section_id')
            ->selectRaw('instructor_id, course_id, avg(course_rating) as average')->groupBy('instructor_id', 'course_id')->get()
            ->mapWithKeys(fn ($r) => ["$r->instructor_id-$r->course_id" => round($r->average, 1)]);
    }

    public function build(Section $section): array
    {
        $students = $this->students($section);
        $graded = $students->whereNotNull('grade');
        $assessments = $section->assessments()->published()->get();
        $best = $this->record->bestGrades($section);

        return [
            'totals' => [
                'students' => $students->count(), 'average' => $graded->isEmpty() ? null : round($graded->avg('grade'), 1),
                'attendance' => round($students->pluck('attendance.rate')->filter()->avg() ?? 0, 1), 'progress' => round($students->avg('progress') ?? 0),
            ],
            'distribution' => collect([[0, 50], [50, 60], [60, 70], [70, 80], [80, 90], [90, 101]])->map(fn ($r) => [
                'label' => $r[0].'–'.min(100, $r[1] === 101 ? 100 : $r[1] - 1), 'count' => $graded->filter(fn ($s) => $s['grade'] >= $r[0] && $s['grade'] < $r[1])->count(),
            ]),
            'assessments' => $assessments->map(function ($a) use ($best, $students) {
                $scores = $best->map(fn ($g) => $g->get($a->id))->filter()->map(fn ($s) => $s->score / $a->max_score * 100);

                return $a->only(['id', 'title', 'type']) + ['average' => $scores->isEmpty() ? null : round($scores->avg(), 1), 'graded' => $scores->count(), 'students' => $students->count()];
            })->whereNotNull('average')->values(),
            'attendance_trend' => $this->attendanceTrend($section),
            'questions' => $this->hardestQuestions($section),
            'gender' => $this->genderTotals($section),
            'attention' => $students->where('risk.level', '!=', 'ok')->sortByDesc(fn ($s) => $s['risk']['level'] === 'high' ? 10 + count($s['risk']['reasons']) : count($s['risk']['reasons']))->take(10)->values(),
        ];
    }

    private function attendanceTrend(Section $section): Collection
    {
        $counts = AttendanceRecord::join('class_sessions', 'class_sessions.id', '=', 'attendance_records.class_session_id')->where('section_id', $section->id)
            ->selectRaw("class_session_id, sum(attendance_records.status in ('present','late')) as came, sum(attendance_records.status = 'absent') as absent")
            ->groupBy('class_session_id')->get()->keyBy('class_session_id');

        return ClassSession::where('section_id', $section->id)->whereIn('id', $counts->keys())->orderBy('starts_at')->get()
            ->map(fn ($s) => ['date' => $s->starts_at, 'rate' => ($total = $counts[$s->id]->came + $counts[$s->id]->absent) ? round($counts[$s->id]->came / $total * 100) : null, 'absent' => (int) $counts[$s->id]->absent]);
    }

    private function hardestQuestions(Section $section): Collection
    {
        $assessments = $section->assessments()->published()->whereIn('type', ['quiz', 'exam'])->with('questions')->get();
        $perStudent = Submission::whereIn('assessment_id', $assessments->modelKeys())->where('status', 'graded')
            ->join('submission_answers', 'submission_answers.submission_id', '=', 'submissions.id')
            ->selectRaw('question_id, submissions.student_id, avg(submission_answers.score) as score')->groupBy('question_id', 'submissions.student_id');
        $rates = DB::query()->fromSub($perStudent, 'student_question_scores')
            ->selectRaw('question_id, avg(score) as score, count(*) as answers')->groupBy('question_id')->get()->keyBy('question_id');

        return $assessments->flatMap(fn ($a) => $a->questions
            ->filter(fn ($q) => ($rates[$q->id]->answers ?? 0) >= self::MIN_GROUP && $q->points > 0)
            ->map(fn ($q) => [
                'id' => $q->id, 'body' => $q->body, 'assessment' => $a->title, 'correct' => round($rates[$q->id]->score / $q->points * 100),
            ]))
            ->sortBy('correct')->take(4)->values();
    }

    /** Totals only, and only when no group could identify a student. */
    private function genderTotals(Section $section): ?array
    {
        $counts = $section->students()->join('student_profiles', 'student_profiles.user_id', '=', 'users.id')
            ->selectRaw('student_profiles.gender, count(*) as total')->groupBy('student_profiles.gender')->pluck('total', 'gender');
        $female = (int) ($counts['female'] ?? 0);
        $male = (int) ($counts['male'] ?? 0);

        return min($female, $male) >= self::MIN_GROUP ? compact('female', 'male') : null;
    }
}
