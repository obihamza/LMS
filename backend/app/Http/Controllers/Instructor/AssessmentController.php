<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\AuditLog;
use App\Models\Section;
use App\Models\Submission;
use App\Notifications\PortalNotice;
use App\Services\AttemptClock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;

class AssessmentController extends Controller
{
    public function store(Request $request, Section $section)
    {
        $this->authorize('manage', $section);
        $assessment = $section->assessments()->create(['status' => 'draft'] + $this->fields($request));

        return $this->message('saved', ['assessment' => $assessment], 201);
    }

    public function update(Request $request, Assessment $assessment)
    {
        $this->authorize('manage', $assessment);
        $status = $request->validate(['status' => 'required|in:draft,published'])['status'];
        $fields = $this->fields($request);
        abort_if($status === 'published' && $fields['type'] === 'quiz' && ! $assessment->questions()->exists(), 422, __('portal.needs_questions'));
        abort_if($status === 'draft' && $assessment->submissions()->exists(), 422, __('portal.has_submissions'));
        // Scores already given would change their meaning.
        abort_if(($fields['type'] !== $assessment->type || (float) $fields['max_score'] !== $assessment->max_score) && $assessment->submissions()->exists(), 422, __('portal.basis_locked'));
        $publishedNow = $status === 'published' && $assessment->status === 'draft';
        $assessment->update($fields + ['status' => $status]);
        if ($publishedNow) {
            Notification::send($assessment->section->students, new PortalNotice(__('portal.notice.assessment'), $assessment->title, "/app/assessments/$assessment->id"));
        }

        return $this->message('saved', ['assessment' => $assessment]);
    }

    public function destroy(Assessment $assessment)
    {
        $this->authorize('manage', $assessment);
        abort_if($assessment->submissions()->exists(), 422, __('portal.has_submissions'));
        $assessment->delete();

        return $this->message('deleted');
    }

    /** Replaces the question set. Locked once any attempt exists, so every student sits the same quiz. */
    public function questions(Request $request, Assessment $assessment)
    {
        $this->authorize('manage', $assessment);
        abort_unless(in_array($assessment->type, ['quiz', 'exam'], true), 422, __('portal.forbidden'));
        abort_if($assessment->submissions()->exists(), 422, __('portal.locked'));
        $data = $request->validate([
            'questions' => 'present|array|max:60', 'questions.*.type' => 'required|in:choice,true_false,short', 'questions.*.body' => 'required|string|max:3000',
            'questions.*.options' => 'nullable|array|max:6', 'questions.*.options.*' => 'required|string|max:500|distinct:ignore_case', 'questions.*.correct_answer' => 'required|string|max:3000',
            'questions.*.explanation' => 'nullable|string|max:2000', 'questions.*.points' => 'required|numeric|between:0.5,100', 'questions.*.source' => 'nullable|in:instructor,generated',
        ]);
        foreach ($data['questions'] as $q) {
            abort_if($q['type'] === 'true_false' && count($q['options'] ?? []) !== 2, 422, __('validation.size.array', ['attribute' => 'options', 'size' => 2]));
            abort_if($q['type'] !== 'short' && (count($q['options'] ?? []) < 2 || ! in_array($q['correct_answer'], $q['options'], true)), 422, __('validation.in', ['attribute' => $q['body']]));
        }
        DB::transaction(function () use ($assessment, $data) {
            $assessment->questions()->delete();
            foreach ($data['questions'] as $i => $q) {
                $assessment->questions()->create(['position' => $i + 1, 'source' => $q['source'] ?? 'instructor'] + $q);
            }
        });

        return $this->message('saved');
    }

    /** The latest attempt of every student, including those who handed in nothing. */
    public function submissions(Assessment $assessment, AttemptClock $clock)
    {
        $this->authorize('manage', $assessment);
        $clock->closeExpired(fn ($q) => $q->where('assessment_id', $assessment->id));
        $latest = $assessment->submissions()->where('status', '!=', 'draft')->orderBy('attempt')->get()->keyBy('student_id');

        return [
            'assessment' => $assessment->load('section.course:id,code,name,name_en')->toArray() + ['online' => $assessment->isOnline()],
            'students' => $assessment->section->students()->with('studentProfile:id,user_id,student_number')->orderBy('name')->get()->map(fn ($s) => [
                'id' => $s->id, 'name' => $s->name, 'student_number' => $s->studentProfile?->student_number,
                'submission' => $latest->get($s->id)?->only(['id', 'status', 'attempt', 'submitted_at', 'is_late', 'score', 'published_at', 'file_name', 'resubmit_by']),
            ]),
        ];
    }

    public function submission(Submission $submission)
    {
        $this->authorize('grade', $submission);
        abort_if(in_array($submission->status, ['draft', 'in_progress'], true), 404);
        $submission->load('student:id,name', 'assessment.section.course:id,code,name,name_en', 'answers.question');
        $queue = Submission::where('status', 'submitted')->whereHas('assessment.section', fn ($q) => $q->where('instructor_id', $submission->assessment->section->instructor_id))
            ->oldest('submitted_at')->oldest('id')->get(['id', 'assessment_id', 'submitted_at']);
        $same = $queue->where('assessment_id', $submission->assessment_id);
        // Moving on always goes forward in the queue, so skipping one does not bring it straight back.
        $after = $same->first(fn ($s) => [$s->submitted_at, $s->id] > [$submission->submitted_at, $submission->id]) ?? $same->where('id', '!=', $submission->id)->first();
        $next = $after?->id ?? $queue->where('id', '!=', $submission->id)->first()?->id;

        $others = Submission::where(['assessment_id' => $submission->assessment_id, 'student_id' => $submission->student_id])->where('status', '!=', 'draft');

        return [
            'submission' => $submission, 'next' => $next, 'can_return' => $this->returnable($submission), 'left' => $same->count(), 'next_is_other_work' => $next !== null && $after === null,
            'phrases' => $this->usedFeedback($submission),
            'previous' => (clone $others)->where('status', 'returned')->where('attempt', '<', $submission->attempt)->latest('attempt')->first(['id', 'attempt', 'feedback']),
            'newer' => $others->where('attempt', '>', $submission->attempt)->latest('attempt')->value('id'),
        ];
    }

    public function grade(Request $request, Submission $submission)
    {
        $this->authorize('grade', $submission);
        abort_unless(in_array($submission->status, ['submitted', 'returned', 'graded'], true), 422, __('portal.forbidden'));
        abort_if($submission->status === 'returned' && $this->superseded($submission), 422, __('portal.superseded'));
        $assessment = $submission->assessment;
        abort_if($this->finalized($assessment, [$submission->student_id]), 422, __('portal.final_locked'));
        $before = $submission->published_at ? $submission->score : null;
        $data = $request->validate([
            'score' => ['required', 'numeric', 'min:0', "max:$assessment->max_score"], 'rubric_scores' => 'nullable|array', 'rubric_scores.*' => 'numeric|min:0',
            'feedback' => 'nullable|string|max:5000', 'publish' => 'required|boolean', 'answer_scores' => 'nullable|array', 'answer_scores.*' => 'numeric|min:0',
        ]);
        $criteria = $assessment->rubric ?? [];
        if ($criteria) {
            $rubricScores = $data['rubric_scores'] ?? [];
            abort_if(count($rubricScores) !== count($criteria), 422, __('validation.size.array', ['attribute' => 'rubric scores', 'size' => count($criteria)]));
            abort_if(abs(array_sum($rubricScores) - (float) $data['score']) >= 0.01, 422, __('validation.same', ['attribute' => 'rubric total', 'other' => 'grade']));
        }
        foreach ($data['rubric_scores'] ?? [] as $index => $score) {
            $criterion = $assessment->rubric[$index] ?? null;
            abort_if($criterion === null, 422, __('validation.max.array', ['attribute' => 'rubric scores', 'max' => count($assessment->rubric ?? [])]));
            abort_if($score > $criterion['max'], 422, __('validation.max.numeric', ['attribute' => 'rubric score', 'max' => $criterion['max']]));
        }
        $answers = $submission->answers()->with('question')->get()->keyBy('id');
        $answerScores = $data['answer_scores'] ?? [];
        abort_if(collect(array_keys($answerScores))->diff($answers->keys())->isNotEmpty(), 422, __('validation.in', ['attribute' => 'answer score']));
        foreach ($answerScores as $id => $score) {
            abort_if($score > $answers[$id]->question->points, 422, __('validation.max.numeric', ['attribute' => 'answer score', 'max' => $answers[$id]->question->points]));
        }
        if ($assessment->isOnline()) {
            abort_if(count($answerScores) !== $answers->count(), 422, __('validation.size.array', ['attribute' => 'answer scores', 'size' => $answers->count()]));
            $totalPoints = $answers->sum(fn ($answer) => $answer->question->points);
            $calculated = round(array_sum($answerScores) / max($totalPoints, 1) * $assessment->max_score, 2);
            abort_if(abs($calculated - (float) $data['score']) >= 0.01, 422, __('validation.same', ['attribute' => 'answer total', 'other' => 'grade']));
        }
        DB::transaction(function () use ($submission, $data, $request, $answers) {
            foreach ($data['answer_scores'] ?? [] as $id => $score) {
                $answers[$id]->update(['score' => $score]);
            }
            $submission->update([
                ...collect($data)->only(['score', 'rubric_scores', 'feedback'])->all(), 'status' => 'graded', 'resubmit_by' => null, 'graded_by' => $request->user()->id, 'graded_at' => now(),
                'published_at' => $data['publish'] ? ($submission->published_at ?? now()) : $submission->published_at,
            ]);
        });
        if ($before !== null && $before !== $submission->score) {
            AuditLog::record('grade.changed', $submission, ['score' => $before], ['score' => $submission->score]);
        }
        if ($data['publish']) {
            $submission->student->notify(new PortalNotice(__('portal.notice.graded'), $assessment->title, "/app/assessments/$assessment->id"));
        }

        return $this->message('saved');
    }

    /** Sends written work back with a note and a new deadline. The student keeps the attempt. */
    public function sendBack(Request $request, Submission $submission)
    {
        $this->authorize('grade', $submission);
        abort_unless($this->returnable($submission), 422, __('portal.not_returnable'));
        $data = $request->validate(['feedback' => 'required|string|min:5|max:5000', 'resubmit_by' => 'required|date|after:now']);
        abort_if($request->date('resubmit_by')->lt($submission->assessment->due_at->startOfMinute()), 422, __('portal.return_too_early'));
        $submission->update([
            'status' => 'returned', 'feedback' => $data['feedback'], 'resubmit_by' => $request->date('resubmit_by')->utc(),
            'score' => null, 'rubric_scores' => null, 'graded_by' => $request->user()->id, 'graded_at' => null,
        ]);
        $submission->student->notify(new PortalNotice(__('portal.notice.returned'), $submission->assessment->title, "/app/assessments/$submission->assessment_id"));

        return $this->message('returned');
    }

    /** Notes already written on this work, so a common remark does not have to be typed again. */
    private function usedFeedback(Submission $submission): array
    {
        return Submission::where('assessment_id', $submission->assessment_id)->where('student_id', '!=', $submission->student_id)->where('graded_by', request()->user()->id)
            ->whereNotNull('feedback')->latest('updated_at')->take(60)->pluck('feedback')->countBy()->sortDesc()->keys()->take(5)->all();
    }

    /** A published grade is final, and only the latest version can go back. */
    private function returnable(Submission $submission): bool
    {
        return $submission->assessment->isWritten() && ! $submission->published_at && in_array($submission->status, ['submitted', 'graded'], true) && ! $this->superseded($submission)
            && $submission->assessment->section->enrollments()->where('student_id', $submission->student_id)->where('status', 'enrolled')->exists();
    }

    /** Once the final grade is approved, the marks behind it stay as they were. */
    private function finalized(Assessment $assessment, array $studentIds): bool
    {
        return $assessment->section->enrollments()->whereIn('student_id', $studentIds)->where('status', 'completed')->exists();
    }

    private function superseded(Submission $submission): bool
    {
        return Submission::where(['assessment_id' => $submission->assessment_id, 'student_id' => $submission->student_id])
            ->where('attempt', '>', $submission->attempt)->where('status', '!=', 'draft')->exists();
    }

    /** Bulk entry for paper exams. */
    public function marks(Request $request, Assessment $assessment)
    {
        $this->authorize('manage', $assessment);
        abort_if($assessment->isOnline() || $assessment->type !== 'exam', 422, __('portal.forbidden'));
        $data = $request->validate(['marks' => 'required|array', 'marks.*' => ['nullable', 'numeric', 'min:0', "max:$assessment->max_score"]]);
        abort_if($this->finalized($assessment, array_keys(array_filter($data['marks'], fn ($mark) => $mark !== null))), 422, __('portal.final_locked'));
        $allowed = $assessment->section->students()->pluck('users.id');
        DB::transaction(function () use ($assessment, $data, $allowed, $request) {
            foreach ($data['marks'] as $studentId => $score) {
                if ($score !== null && $allowed->contains($studentId)) {
                    $old = $assessment->submissions()->where(['student_id' => $studentId, 'attempt' => 1])->whereNotNull('published_at')->value('score');
                    $row = $assessment->submissions()->updateOrCreate(['student_id' => $studentId, 'attempt' => 1], [
                        'status' => 'graded', 'score' => $score, 'submitted_at' => $assessment->due_at, 'graded_by' => $request->user()->id, 'graded_at' => now(),
                    ]);
                    if ($old !== null && (float) $old !== $row->score) {
                        AuditLog::record('grade.changed', $row, ['score' => (float) $old], ['score' => $row->score]);
                    }
                }
            }
        });

        return $this->message('saved');
    }

    public function publishGrades(Assessment $assessment)
    {
        $this->authorize('manage', $assessment);
        $rows = DB::transaction(function () use ($assessment) {
            $rows = $assessment->submissions()->with('student')->where('status', 'graded')->whereNull('published_at')->lockForUpdate()->get();
            if ($rows->isNotEmpty()) {
                $assessment->submissions()->whereIn('id', $rows->pluck('id'))->whereNull('published_at')->update(['published_at' => now()]);
            }

            return $rows;
        });
        Notification::send($rows->pluck('student'), new PortalNotice(__('portal.notice.graded'), $assessment->title, "/app/assessments/$assessment->id"));

        return $this->message('grades_published');
    }

    private function fields(Request $request): array
    {
        $data = $request->validate([
            'title' => 'required|string|max:190', 'type' => 'required|in:assignment,project,quiz,exam', 'instructions' => 'nullable|string|max:10000',
            'weight' => 'required|numeric|between:0,100', 'max_score' => 'required|numeric|between:1,1000', 'opens_at' => 'nullable|date', 'due_at' => 'required|date',
            'duration_minutes' => 'nullable|integer|between:1,600', 'room' => 'nullable|string|max:60', 'allow_late' => 'boolean', 'late_penalty' => 'nullable|integer|between:0,100',
            'max_attempts' => 'required|integer|between:1,10', 'rubric' => 'nullable|array|max:10', 'rubric.*.name' => 'required|string|max:120', 'rubric.*.max' => 'required|numeric|between:1,1000',
            'file_types' => 'nullable|array', 'file_types.*' => ['distinct', Rule::in(array_keys(Assessment::FILE_TYPES))],
        ]);
        if ($data['rubric'] ?? null) {
            $rubricTotal = collect($data['rubric'])->sum(fn ($criterion) => (float) $criterion['max']);
            abort_if(abs($rubricTotal - (float) $data['max_score']) >= 0.01, 422, __('validation.same', ['attribute' => 'rubric total', 'other' => 'maximum score']));
        }
        abort_if(isset($data['opens_at']) && $request->date('opens_at')->gte($request->date('due_at')), 422, __('validation.after', ['attribute' => __('validation.attributes.due_at'), 'date' => __('validation.attributes.opens_at')]));

        return ['opens_at' => $request->date('opens_at')?->utc(), 'due_at' => $request->date('due_at')->utc(), 'late_penalty' => $data['late_penalty'] ?? 0] + $data;
    }
}
