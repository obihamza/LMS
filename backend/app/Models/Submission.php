<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Submission extends Model
{
    protected $fillable = [
        'assessment_id', 'student_id', 'attempt', 'status', 'body', 'file_path', 'file_name', 'started_at', 'submitted_at',
        'is_late', 'score', 'rubric_scores', 'feedback', 'resubmit_by', 'graded_by', 'graded_at', 'published_at',
    ];

    protected $hidden = ['file_path'];

    protected $casts = [
        'started_at' => 'datetime', 'submitted_at' => 'datetime', 'graded_at' => 'datetime', 'published_at' => 'datetime', 'resubmit_by' => 'datetime',
        'is_late' => 'boolean', 'score' => 'float', 'rubric_scores' => 'array',
    ];

    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(SubmissionAnswer::class);
    }

    /** Attempts the instructor has received. A draft or a running quiz is not handed in. */
    public function scopeHandedIn(Builder $query): void
    {
        $query->whereNotIn('submissions.status', ['draft', 'in_progress']);
    }

    /** A grade stays private to the instructor until it is published. */
    public function forStudent(): array
    {
        $data = $this->only(['id', 'assessment_id', 'attempt', 'status', 'body', 'file_name', 'started_at', 'submitted_at', 'is_late', 'published_at']);

        if ($this->published_at) {
            return $data + $this->only(['score', 'feedback', 'rubric_scores']);
        }

        if ($data['status'] === 'graded') {
            $data['status'] = 'submitted';
        }

        // Work sent back carries the instructor's note, but no grade.
        $returned = $this->status === 'returned';

        return $data + ['score' => null, 'rubric_scores' => null, 'feedback' => $returned ? $this->feedback : null, 'resubmit_by' => $returned ? $this->resubmit_by : null];
    }
}
