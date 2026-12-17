<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lesson extends Model
{
    protected $fillable = ['module_id', 'title', 'type', 'body', 'url', 'file_path', 'file_name', 'duration_minutes', 'position', 'is_preview'];

    protected $casts = ['is_preview' => 'boolean'];

    protected $appends = ['has_file'];

    protected $hidden = ['file_path'];

    public function getHasFileAttribute(): bool
    {
        return (bool) ($this->attributes['file_path'] ?? null);
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }
}
