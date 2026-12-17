<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Enrollment extends Model
{
    protected $fillable = ['student_id', 'section_id', 'status', 'final_score', 'finalized_at'];

    protected $casts = ['final_score' => 'float', 'finalized_at' => 'datetime'];

    public function passed(): bool
    {
        return $this->status === 'completed' && $this->section->course->passes($this->final_score);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }
}
