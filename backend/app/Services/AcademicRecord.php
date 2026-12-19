<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\LessonProgress;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Every derived academic figure comes from here, so the student, the instructor
 * and the Computer Center always see the same number for the same record.
 */
class AcademicRecord
{
    /** Share of a class that must exist before a distribution is shown to a student. */
    public const MIN_CLASS_SAMPLE = 6;

    /**
     * The grade that counts per assessment and student: the best attempt.
     *
     * @return Collection<int, Collection<int, Submission>> student id => assessment id => submission
     */
    public function bestGrades(Section $section, ?int $studentId = null, bool $publishedOnly = true): Collection
    {
        return Submission::whereIn('assessment_id', $section->assessments()->published()->select('id'))
            ->when($studentId, fn ($q) => $q->where('student_id', $studentId))
            ->when($publishedOnly, fn ($q) => $q->whereNotNull('published_at'))
            ->whereNotNull('score')->orderBy('score')
            ->get(['id', 'assessment_id', 'student_id', 'score', 'published_at', 'is_late'])
            ->groupBy('student_id')->map(fn ($rows) => $rows->keyBy('assessment_id'));
    }

    /** Weighted percentage over graded work only. Null until something is graded. */
    public function currentGrade(Collection $assessments, ?Collection $grades): ?float
    {
        $weight = $earned = 0;
        foreach ($assessments as $assessment) {
            $grade = $grades?->get($assessment->id);
            if ($grade && $assessment->max_score > 0) {
                $weight += $assessment->weight;
                $earned += $assessment->weight * $grade->score / $assessment->max_score;
            }
        }

        return $weight > 0 ? round($earned / $weight * 100, 1) : null;
    }

    /** Final mark out of 100, where ungraded work counts as zero. */
    public function finalGrade(Collection $assessments, ?Collection $grades): float
    {
        $total = $assessments->sum('weight') ?: 1;

        return round($assessments->sum(fn ($a) => $a->max_score > 0 ? $a->weight * ($grades?->get($a->id)?->score ?? 0) / $a->max_score : 0) / $total * 100, 1);
    }

    /**
     * Absence is measured against all planned meetings of the term. Excused absences do not count.
     *
     * @return Collection<int, array> keyed by student id
     */
    public function attendance(Section $section, ?int $studentId = null): Collection
    {
        $planned = $section->classSessions()->count();
        $allowed = (int) floor($planned * $section->course->absence_limit / 100);

        return AttendanceRecord::query()
            ->join('class_sessions', 'class_sessions.id', '=', 'attendance_records.class_session_id')
            ->where('class_sessions.section_id', $section->id)
            ->when($studentId, fn ($q) => $q->where('student_id', $studentId))
            ->selectRaw('student_id, attendance_records.status as status, count(*) as total')
            ->groupBy('student_id', 'attendance_records.status')->get()->groupBy('student_id')
            ->map(fn ($rows) => $this->attendanceSummary($rows->pluck('total', 'status'), $planned, $allowed));
    }

    public function attendanceSummary(Collection $counts, int $planned, int $allowed): array
    {
        [$present, $late, $absent, $excused] = array_map(fn ($key) => (int) ($counts[$key] ?? 0), ['present', 'late', 'absent', 'excused']);
        $counted = $present + $late + $absent;

        return compact('present', 'late', 'absent', 'excused', 'planned', 'allowed') + [
            'rate' => $counted ? round(($present + $late) / $counted * 100, 1) : null,
            'remaining' => $allowed - $absent,
        ];
    }

    /** @return Collection<int, float> completed lessons in percent, keyed by student id */
    public function progress(Section $section, ?int $studentId = null): Collection
    {
        $total = $section->lessons()->count();

        return LessonProgress::whereNotNull('completed_at')
            ->whereIn('lesson_id', $section->lessons()->select('lessons.id'))
            ->when($studentId, fn ($q) => $q->where('student_id', $studentId))
            ->selectRaw('student_id, count(*) as done')->groupBy('student_id')->pluck('done', 'student_id')
            ->map(fn ($done) => $total ? round($done / $total * 100) : 0);
    }

    /** Work past its deadline that was never handed in. Paper exams are excluded. */
    public function missing(Collection $assessments, Collection $submittedIds): Collection
    {
        return $assessments->filter(fn (Assessment $a) => $a->type !== 'exam' && $a->due_at->isPast() && ! $submittedIds->contains($a->id))->values();
    }

    /**
     * A plain rule, not a prediction: each reason is a fact the student can check and act on.
     *
     * @return array{level: string, reasons: array<int, array{code: string, value: int|float}>}
     */
    public function risk(?float $grade, ?array $attendance, int $missing): array
    {
        $reasons = [];
        $weight = 0;
        if ($grade !== null && $grade < 65) {
            $reasons[] = ['code' => 'grade', 'value' => $grade];
            $weight += $grade < 55 ? 2 : 1;
        }
        if ($attendance && $attendance['absent'] > 0 && $attendance['remaining'] <= 1) {
            $reasons[] = ['code' => $attendance['remaining'] < 0 ? 'absence_over' : 'absence_near', 'value' => $attendance['absent']];
            $weight += $attendance['remaining'] < 0 ? 2 : 1;
        }
        if ($missing > 0) {
            $reasons[] = ['code' => 'missing', 'value' => $missing];
            $weight++;
        }

        return ['level' => $weight >= 2 ? 'high' : ($weight === 1 ? 'watch' : 'ok'), 'reasons' => $reasons];
    }

    /** One student's position in one section. */
    public function sectionSummary(Section $section, User $student): array
    {
        $assessments = $section->assessments()->published()->get();
        $grades = $this->bestGrades($section, $student->id)->get($student->id);
        $attendance = $this->attendance($section, $student->id)->get($student->id);
        $handedIn = Submission::where('student_id', $student->id)->whereIn('assessment_id', $assessments->pluck('id'))
            ->handedIn()->pluck('assessment_id')->unique();
        $missing = $this->missing($assessments, $handedIn);
        $grade = $this->currentGrade($assessments, $grades);

        return [
            'grade' => $grade,
            'letter' => $grade !== null ? $section->course->band($grade)['letter'] : null,
            'graded_weight' => $assessments->whereIn('id', $grades?->keys() ?? [])->sum('weight'),
            'attendance' => $attendance,
            'progress' => $this->progress($section, $student->id)->get($student->id, 0),
            'missing' => $missing->map->only(['id', 'title', 'type', 'due_at'])->all(),
            'risk' => $this->risk($grade, $attendance, $missing->count()),
        ];
    }

    /** Term and cumulative GPA from approved final marks. */
    public function transcript(User $student): array
    {
        $rows = Enrollment::with('section.course', 'section.term')->where('student_id', $student->id)
            ->where('status', 'completed')->whereNotNull('final_score')->get();

        $points = $hours = $passed = 0;
        $terms = $rows->groupBy('section.academic_term_id')->sortBy(fn ($g) => $g->first()->section->term->starts_on)->values()
            ->map(function ($group) use (&$points, &$hours, &$passed) {
                $term = $group->first()->section->term;
                $termPoints = $termHours = 0;
                $courses = $group->map(function ($enrollment) use (&$termPoints, &$termHours, &$passed) {
                    $course = $enrollment->section->course;
                    $band = $course->band($enrollment->final_score);
                    $termPoints += $band['points'] * $course->credit_hours;
                    $termHours += $course->credit_hours;
                    $passed += $band['points'] > 0 ? $course->credit_hours : 0;

                    return $course->only(['id', 'code', 'name', 'name_en', 'credit_hours'])
                        + ['score' => $enrollment->final_score, 'letter' => $band['letter'], 'points' => $band['points']];
                })->values();
                $points += $termPoints;
                $hours += $termHours;

                return [
                    'term' => $term->only(['id', 'name', 'name_en']), 'courses' => $courses, 'hours' => $termHours,
                    'gpa' => round($termPoints / $termHours, 2), 'cumulative' => round($points / $hours, 2),
                ];
            });

        return [
            'terms' => $terms, 'gpa' => $hours ? round($points / $hours, 2) : null, 'points' => round($points, 2),
            'attempted_hours' => $hours, 'passed_hours' => $passed,
            'degree_hours' => $student->studentProfile?->department?->degree_hours,
        ];
    }
}
