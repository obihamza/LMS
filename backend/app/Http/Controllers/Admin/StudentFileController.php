<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\AuditLog;
use App\Models\Enrollment;
use App\Models\User;
use App\Services\AcademicRecord;
use Illuminate\Http\Request;

/** One student's registration file: courses, approved grades, and who changed what. No coursework, gender or messages. */
class StudentFileController extends Controller
{
    public function show(Request $request, User $user, AcademicRecord $record)
    {
        abort_unless($user->isStudent(), 404);
        $user->load('studentProfile.department:id,name,name_en,degree_hours');
        $enrollments = $user->enrollments()->with('section.course:id,code,name,name_en,credit_hours', 'section.instructor:id,name', 'section.term:id,name,name_en,is_current')->get();

        return [
            'student' => $user->only(['id', 'name', 'photo', 'email', 'phone', 'status', 'is_deleted', 'created_at']) + [
                'student_number' => $user->studentProfile?->student_number, 'level' => $user->studentProfile?->level, 'department' => $user->studentProfile?->department?->only(['id', 'name', 'name_en']),
            ],
            'term' => AcademicTerm::current()?->only(['id', 'name', 'name_en']),
            'courses' => $enrollments->where('status', '!=', 'completed')->sortBy('section.course.code')->map(fn (Enrollment $e) => [
                'id' => $e->id, 'status' => $e->status, 'section_id' => $e->section_id, 'number' => $e->section->number, 'course' => $e->section->course, 'instructor' => $e->section->instructor->name, 'term' => $e->section->term, 'since' => $e->created_at,
            ])->values(),
            'transcript' => $record->transcript($user),
            'history' => $request->user()->permitted('audit') ? AuditLog::with('actor:id,name')
                ->where(fn ($q) => $q->where('subject_type', 'User')->where('subject_id', $user->id))
                ->orWhere(fn ($q) => $q->where('subject_type', 'Enrollment')->whereIn('subject_id', $enrollments->pluck('id')))
                ->latest('created_at')->latest('id')->take(10)->get(['id', 'actor_id', 'action', 'created_at']) : null,
        ];
    }
}
