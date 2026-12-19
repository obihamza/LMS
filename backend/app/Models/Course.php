<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

class Course extends Model
{
    /** The scale a new course starts with. Each band is the lowest percentage that earns the letter. */
    public const DEFAULT_SCALE = [
        ['letter' => 'A', 'min' => 90, 'points' => 4.0],
        ['letter' => 'A-', 'min' => 85, 'points' => 3.7],
        ['letter' => 'B+', 'min' => 80, 'points' => 3.3],
        ['letter' => 'B', 'min' => 75, 'points' => 3.0],
        ['letter' => 'C+', 'min' => 70, 'points' => 2.5],
        ['letter' => 'C', 'min' => 65, 'points' => 2.0],
        ['letter' => 'D+', 'min' => 60, 'points' => 1.5],
        ['letter' => 'D', 'min' => 50, 'points' => 1.0],
        ['letter' => 'F', 'min' => 0, 'points' => 0.0],
    ];

    protected $fillable = ['department_id', 'created_by', 'prerequisite_id', 'code', 'name', 'name_en', 'description', 'description_en', 'credit_hours', 'absence_limit', 'grade_scale', 'price', 'status'];

    protected $attributes = ['absence_limit' => 15];

    /** Loaded only where needed. The price is for the Computer Center; others see the fee, while payments are on. */
    protected $hidden = ['price', 'grade_scale'];

    protected $casts = ['price' => 'float', 'grade_scale' => 'array'];

    protected static function booted(): void
    {
        static::updating(function (self $course) {
            if ($course->isDirty('description') && ! $course->isDirty('description_en')) {
                $course->description_en = null;
            }
        });
        static::creating(fn (self $course) => $course->grade_scale ??= self::DEFAULT_SCALE);
    }

    /** @return array{letter: string, min: int|float, points: int|float} */
    public function band(float $score): array
    {
        return collect($this->grade_scale)->sortByDesc('min')->first(fn ($band) => $score >= $band['min'])
            ?? ['letter' => 'F', 'min' => 0, 'points' => 0];
    }

    /** A band worth no points is a fail, whatever its letter. */
    public function passes(?float $score): bool
    {
        return $score !== null && $this->band($score)['points'] > 0;
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function prerequisite(): BelongsTo
    {
        return $this->belongsTo(self::class, 'prerequisite_id');
    }

    public function sections(): HasMany
    {
        return $this->hasMany(Section::class);
    }

    public function enrollments(): HasManyThrough
    {
        return $this->hasManyThrough(Enrollment::class, Section::class);
    }
}
