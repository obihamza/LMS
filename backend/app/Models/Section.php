<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Section extends Model
{
    protected $fillable = ['course_id', 'academic_term_id', 'instructor_id', 'number', 'capacity', 'status'];

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function term(): BelongsTo
    {
        return $this->belongsTo(AcademicTerm::class, 'academic_term_id');
    }

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    /** Students who have not withdrawn. */
    public function students(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'enrollments', 'section_id', 'student_id')
            ->wherePivot('status', '!=', 'withdrawn')->withPivot(['id', 'status', 'final_score']);
    }
}
