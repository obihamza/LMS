<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ClassSession extends Model
{
    protected $fillable = ['section_id', 'starts_at', 'ends_at', 'room', 'topic'];

    // Keep schedule comparisons timezone-aware throughout attendance workflows.
    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime'];

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function records(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class);
    }
}
