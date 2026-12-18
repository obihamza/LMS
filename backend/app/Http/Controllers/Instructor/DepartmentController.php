<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\Course;
use App\Models\Section;
use App\Models\User;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    public function __invoke(Request $request): array
    {
        $actor = $request->user();
        abort_unless($actor->isDepartmentHead() && $actor->instructorProfile?->department, 403, __('portal.forbidden'));
        $department = $actor->instructorProfile->department;
        $term = AcademicTerm::current();
        $courses = Course::where('department_id', $department->id)
            ->with('creator:id,name')->orderBy('code')
            ->get(['id', 'name', 'name_en', 'code', 'credit_hours', 'created_by', 'description', 'description_en', 'status']);
        $sections = Section::whereIn('course_id', $courses->modelKeys())
            ->where('academic_term_id', $term?->id)
            ->select('id', 'number', 'course_id', 'instructor_id', 'capacity')
            ->with('instructor:id,name')
            ->withCount(['enrollments' => fn ($q) => $q->whereIn('status', ['enrolled', 'completed']), 'lessons'])
            ->orderBy('number')->get();
        $staff = User::active()->where('role', 'instructor')
            ->whereHas('instructorProfile', fn ($q) => $q->where('department_id', $department->id))
            ->get(['id', 'name'])->merge($sections->pluck('instructor')->filter())->unique('id');

        return [
            'department' => $department->only('id', 'name', 'name_en'),
            'term' => $term?->only('name', 'name_en'),
            'courses' => $courses,
            'sections' => $sections->makeHidden('instructor'),
            'instructors' => $staff->sortBy('name')->values(),
        ];
    }
}
