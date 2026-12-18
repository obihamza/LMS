<?php

namespace App\Services;

use App\Models\Submission;
use Closure;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Timing and marking of work answered on screen. The server decides when an attempt ends. */
class AttemptClock
{
    /** Seconds of network delay tolerated after the timer ends. */
    private const GRACE = 20;

    public function endOf(Submission $attempt): Carbon
    {
        $assessment = $attempt->assessment;

        return $assessment->duration_minutes ? $attempt->started_at->copy()->addMinutes($assessment->duration_minutes)->min($assessment->due_at) : $assessment->due_at->copy();
    }

    public function expired(Submission $attempt): bool
    {
        return now()->greaterThan($this->endOf($attempt)->addSeconds(self::GRACE));
    }

    /** Marks attempts whose time ran out while the page was closed, from the answers saved until then. */
    public function closeExpired(?Closure $scope = null): int
    {
        $expired = Submission::with('assessment')->where('status', 'in_progress')->when($scope, $scope)->get()->filter($this->expired(...));
        foreach ($expired as $attempt) {
            DB::transaction(function () use ($attempt) {
                $row = Submission::lockForUpdate()->find($attempt->id);
                if ($row?->status === 'in_progress') {
                    $this->mark($row, $this->endOf($row));
                }
            });
        }

        return $expired->count();
    }

    /** Objective answers are marked at once. Anything with a written answer waits for the instructor. */
    public function mark(Submission $attempt, ?Carbon $at = null): void
    {
        $questions = $attempt->assessment->questions;
        $answers = $attempt->answers()->get()->keyBy('question_id');
        $earned = 0;
        $needsReview = false;
        foreach ($questions as $question) {
            $row = $answers->get($question->id) ?? $attempt->answers()->create(['question_id' => $question->id]);
            if ($question->type === 'short' && filled($row->answer)) {
                $needsReview = true;

                continue;
            }
            $score = $question->type !== 'short' && $row->answer === $question->correct_answer ? $question->points : 0;
            $row->update(['score' => $score]);
            $earned += $score;
        }
        $total = $questions->sum('points') ?: 1;
        $attempt->update(['submitted_at' => $at ?? now(), 'status' => $needsReview ? 'submitted' : 'graded'] + ($needsReview ? [] : [
            'score' => round($earned / $total * $attempt->assessment->max_score, 2), 'graded_at' => now(), 'published_at' => now(),
        ]));
    }
}
