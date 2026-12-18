<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Question extends Model
{
    protected $fillable = ['assessment_id', 'type', 'body', 'options', 'correct_answer', 'explanation', 'points', 'position', 'source'];

    protected $casts = ['options' => 'array', 'points' => 'float'];

    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class);
    }
}
