<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceRecord extends Model
{
    protected $fillable = ['class_session_id', 'student_id', 'status', 'excuse_text', 'excuse_file', 'excuse_status'];

    // Expose excuse files only through the instructor-authorized download route.
    protected $hidden = ['excuse_file'];

    public function classSession(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
