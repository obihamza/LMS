<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    /** What a Computer Center member may be allowed to do. A new member starts with nothing. */
    public const PERMISSIONS = ['accounts', 'admins', 'courses', 'enrollment'];

    protected $fillable = ['name', 'email', 'password', 'role', 'status', 'is_deleted', 'permissions', 'phone'];

    protected $attributes = ['role' => 'student', 'status' => 'active', 'is_deleted' => false];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'permissions' => 'array', 'is_deleted' => 'boolean', 'email_verified_at' => 'datetime'];
    }

    /** Accounts that may sign in. A deleted account keeps its records but never appears here. */
    public function scopeActive(Builder $query): void
    {
        $query->where('status', 'active')->where('is_deleted', false);
    }

    public function isActive(): bool
    {
        return $this->status === 'active' && ! $this->is_deleted;
    }

    public function isStudent(): bool
    {
        return $this->role === 'student';
    }

    public function isInstructor(): bool
    {
        return $this->role === 'instructor';
    }

    public const DEPARTMENT_HEAD = 'department_head';

    public function isDepartmentHead(): bool
    {
        return $this->isInstructor() && in_array(self::DEPARTMENT_HEAD, $this->permissions ?? [], true);
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    /** True when this is a Computer Center member holding at least one of the given permissions. */
    public function permitted(string ...$any): bool
    {
        return $this->isAdmin() && array_intersect($any, $this->permissions ?? []) !== [];
    }

    public function studentProfile(): HasOne
    {
        return $this->hasOne(StudentProfile::class);
    }

    public function instructorProfile(): HasOne
    {
        return $this->hasOne(InstructorProfile::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class, 'student_id');
    }

    public function taughtSections(): HasMany
    {
        return $this->hasMany(Section::class, 'instructor_id');
    }
}
