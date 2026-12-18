<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class Assessment extends Model
{
    /** File types an instructor may allow, and the extensions each one covers. */
    public const FILE_TYPES = [
        'pdf' => ['pdf'], 'word' => ['doc', 'docx'], 'slides' => ['ppt', 'pptx'], 'sheet' => ['xls', 'xlsx'],
        'zip' => ['zip'], 'text' => ['txt'], 'image' => ['png', 'jpg', 'jpeg'],
    ];

    protected $fillable = [
        'section_id', 'title', 'type', 'instructions', 'weight', 'max_score', 'opens_at', 'due_at', 'duration_minutes',
        'room', 'allow_late', 'late_penalty', 'max_attempts', 'rubric', 'file_types', 'status',
    ];

    protected $casts = [
        'opens_at' => 'datetime', 'due_at' => 'datetime', 'allow_late' => 'boolean', 'rubric' => 'array', 'file_types' => 'array',
        'weight' => 'float', 'max_score' => 'float',
    ];

    public function scopePublished(Builder $query): void
    {
        $query->where('status', 'published');
    }

    /** Answered on screen, question by question. An exam without questions is sat on paper. */
    public function isOnline(): bool
    {
        return $this->type === 'quiz' || ($this->type === 'exam' && $this->questions()->exists());
    }

    /** Handed in as text or a file, not answered on screen or on paper. */
    public function isWritten(): bool
    {
        return in_array($this->type, ['assignment', 'project'], true);
    }

    public function allowedExtensions(): array
    {
        return collect(self::FILE_TYPES)->only($this->file_types ?? array_keys(self::FILE_TYPES))->flatten()->all();
    }

    /**
     * Whether one student may hand in written work now, and until when.
     * Work that was sent back gets its own deadline and does not use up an attempt.
     */
    public function windowFor(Collection $attempts): array
    {
        $last = $attempts->where('status', '!=', 'draft')->last();
        $returned = $last?->status === 'returned';
        $used = $attempts->whereNotIn('status', ['draft', 'returned'])->count();
        $early = $this->opens_at?->isFuture() ?? false;
        // Sending work back never shortens the time the whole section was given.
        $deadline = $returned ? $last->resubmit_by->max($this->due_at) : $this->due_at;
        $inTime = $deadline->isFuture() || (! $returned && $this->allow_late);
        $closed = match (true) {
            $early => 'not_open',
            ! $returned && $used >= $this->max_attempts => 'no_attempts',
            ! $inTime => 'deadline_passed',
            default => null,
        };

        return [
            'open' => $closed === null, 'closed_because' => $closed, 'used' => $used, 'returned' => $returned,
            'deadline' => $deadline,
            'late' => $returned ? $last->is_late : $this->due_at->isPast(),
        ];
    }

    /** One word for where a student stands with this work. */
    public function stateFor(Collection $attempts): string
    {
        $last = $attempts->where('status', '!=', 'draft')->last();

        return match (true) {
            (bool) $last?->published_at => 'graded',
            $last?->status === 'in_progress' && $this->due_at->isFuture() => 'in_progress',
            $last?->status === 'returned' => $last->resubmit_by->max($this->due_at)->isFuture() ? 'returned' : 'overdue',
            $last && $last->status !== 'in_progress' => 'submitted',
            $this->type === 'exam' && ! $this->isOnline() => $this->due_at->isPast() ? 'awaiting' : 'scheduled',
            $this->opens_at?->isFuture() ?? false => 'scheduled',
            $this->due_at->isPast() => 'overdue',
            $attempts->contains('status', 'draft') => 'draft',
            default => 'open',
        };
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class)->orderBy('position');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }
}
