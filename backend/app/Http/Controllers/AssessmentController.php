<?php

namespace App\Http\Controllers;

use App\Models\Assessment;
use App\Models\Submission;
use App\Services\AcademicRecord;
use App\Services\AttemptClock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AssessmentController extends Controller
{
    public function show(Request $request, Assessment $assessment, AttemptClock $clock)
    {
        $this->authorize('view', $assessment);
        $user = $request->user();
        $assessment->load('section.course:id,code,name,name_en')->loadCount('questions');
        $data = ['assessment' => $assessment->toArray() + ['online' => $assessment->isOnline()]];

        if (! $user->isStudent()) {
            return $data + ['questions' => $user->isInstructor() ? $assessment->questions : [], 'locked' => $assessment->submissions()->exists()];
        }

        $clock->closeExpired(fn ($q) => $q->where(['assessment_id' => $assessment->id, 'student_id' => $user->id]));
        $all = $assessment->submissions()->where('student_id', $user->id)->orderBy('attempt')->get();
        $attempts = $all->where('status', '!=', 'draft');
        $running = $attempts->firstWhere('status', 'in_progress');

        return $data + [
            'attempts' => $attempts->map->forStudent()->values(),
            'draft' => $all->firstWhere('status', 'draft')?->only(['id', 'body', 'file_name', 'updated_at']),
            'window' => $assessment->isWritten() ? $assessment->windowFor($all) : null,
            'server_time' => now(),
            // Questions are sent only while an attempt runs, and the key only once the deadline has passed.
            'running' => $running ? ['id' => $running->id, 'started_at' => $running->started_at, 'answers' => (object) $running->answers->pluck('answer', 'question_id')->all(), 'questions' => $assessment->questions->map->only(['id', 'type', 'body', 'options', 'points'])] : null,
            'review' => $this->review($assessment, $attempts->whereNotNull('published_at')->last()),
            'distribution' => $this->distribution($assessment, $user->id),
        ];
    }

    public function file(Submission $submission)
    {
        $this->authorize('view', $submission);
        abort_unless($submission->file_path && Storage::exists($submission->file_path), 404);

        return Storage::download($submission->file_path, $submission->file_name);
    }

    private function review(Assessment $assessment, ?Submission $submission): ?array
    {
        if (! $submission || ! $assessment->isOnline() || $assessment->due_at->isFuture()) {
            return null;
        }
        $answers = $submission->answers->keyBy('question_id');

        return $assessment->questions->map(fn ($q) => $q->only(['id', 'type', 'body', 'options', 'correct_answer', 'explanation', 'points'])
            + ['answer' => $answers->get($q->id)?->answer, 'score' => $answers->get($q->id)?->score])->all();
    }

    private function distribution(Assessment $assessment, int $studentId): ?array
    {
        $scores = $assessment->submissions()->whereNotNull('published_at')->whereNotNull('score')->where('student_id', '!=', $studentId)
            ->selectRaw('max(score) as best')->groupBy('student_id')->pluck('best')->map(fn ($s) => $s / $assessment->max_score * 100)->sort()->values();
        $mine = $assessment->submissions()->where('student_id', $studentId)->whereNotNull('published_at')->exists();
        if (! $mine || $scores->count() < AcademicRecord::MIN_CLASS_SAMPLE) {
            return null;
        }

        return ['low' => round($scores->first()), 'high' => round($scores->last()), 'mean' => round($scores->avg()), 'median' => round($scores->median()), 'count' => $scores->count()];
    }
}
