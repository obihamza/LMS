<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\Course;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Faculty;
use App\Models\Lesson;
use App\Models\User;
use App\Services\PaymentDesk;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

/** Public pages. Nothing here exposes a student. */
class CatalogController extends Controller
{
    public function __construct(private PaymentDesk $desk) {}

    public function home()
    {
        $courses = $this->withFees(Course::where('status', 'published')->with('department')->withCount(['enrollments as students_count' => fn ($q) => $q->where('enrollments.status', '!=', 'withdrawn')])->get());
        $instructors = User::active()->where('role', 'instructor')->with('instructorProfile.department')->withCount('taughtSections')
            ->orderByDesc('taught_sections_count')->orderBy('id')->take(4)->get()->map(fn ($u) => $this->publicInstructor($u));

        return [
            'featured' => $courses->sortByDesc('students_count')->take(6)->values(),
            'instructors' => $instructors,
            'showcase' => ($video = $this->previews()->first()) ? $this->previewCard($video) + [
                'course' => $video->module->section->course->only(['id', 'code', 'name', 'name_en']), 'instructor' => $video->module->section->instructor->name,
            ] : null,
            'faculties' => Faculty::with('departments')->get(),
            'counts' => [
                'courses' => $courses->count(), 'instructors' => User::active()->where('role', 'instructor')->count(),
                'students' => User::active()->where('role', 'student')->count(), 'faculties' => Faculty::count(),
                'departments' => Department::count(),
                'lectures' => Lesson::where('type', 'video')->whereHas('module.section', fn ($q) => $q->where('academic_term_id', AcademicTerm::current()?->id)->whereHas('course', fn ($course) => $course->where('status', 'published')))->count(),
            ],
            'term' => AcademicTerm::current()?->only(['name', 'name_en', 'starts_on', 'ends_on', 'enrollment_open']),
        ];
    }

    public function index(Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:80', 'faculty' => 'nullable|integer', 'department' => 'nullable|integer']);
        $courses = Course::where('status', 'published')->with('department.faculty', 'prerequisite:id,code,name,name_en')
            ->when($filters['search'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->where('name', 'like', "%$s%")->orWhere('name_en', 'like', "%$s%")->orWhere('code', 'like', "%$s%")))
            ->when($filters['department'] ?? null, fn ($q, $id) => $q->where('department_id', $id))
            ->when($filters['faculty'] ?? null, fn ($q, $id) => $q->whereHas('department', fn ($q) => $q->where('faculty_id', $id)))
            ->orderBy('code')->get();

        return ['courses' => $this->withFees($courses)];
    }

    public function show(Request $request, Course $course)
    {
        abort_unless($course->status === 'published', 404);
        $user = $request->user('sanctum');
        $term = AcademicTerm::current();
        $course = $this->withFees(collect([$course->load('department.faculty', 'prerequisite:id,code,name,name_en')]))->first()->makeVisible('grade_scale');
        $sections = $course->sections()->with('course', 'instructor.instructorProfile.department', 'modules.lessons', 'classSessions')->where('academic_term_id', $term?->id)
            ->withCount(['enrollments as enrolled_count' => fn ($q) => $q->where('status', 'enrolled')])->get();
        $mine = $user?->isStudent() ? Enrollment::where('student_id', $user->id)->whereIn('section_id', $course->sections()->select('id'))->get()->keyBy('section_id') : collect();

        return [
            'course' => $course,
            'term' => $term?->only(['name', 'name_en', 'enrollment_open']),
            'sections' => $sections->map(fn ($s) => [
                ...$s->only(['id', 'number', 'capacity', 'status', 'enrolled_count']),
                'instructor' => $this->publicInstructor($s->instructor),
                'meetings' => $s->classSessions->take(2)->map->only(['starts_at', 'ends_at', 'room'])->values(),
                'my_status' => $mine->get($s->id)?->status,
                'must_pay' => $this->desk->owes($user?->isStudent() ? $user : null, $s),
            ]),
            'outline' => $sections->first()?->modules->map(fn ($m) => ['title' => $m->title, 'lessons' => $m->lessons->map->only(['title', 'type', 'duration_minutes'])]) ?? [],
            'previews' => $this->previews()->whereHas('module.section', fn ($q) => $q->where('course_id', $course->id))->take(1)->get()->map(fn ($v) => $this->previewCard($v)),
            'passed' => $mine->contains(fn ($e) => $e->status === 'completed' && $course->passes($e->final_score)),
        ];
    }

    public function instructor(User $user)
    {
        abort_unless($user->isInstructor() && $user->isActive(), 404);
        $user->load('instructorProfile.department.faculty');

        return [
            'instructor' => $this->publicInstructor($user) + ['email' => $user->email, 'bio' => $user->instructorProfile->bio, 'office' => $user->instructorProfile->office, 'office_hours' => $user->instructorProfile->office_hours],
            'courses' => $this->withFees(Course::where('status', 'published')->with('department')
                ->whereHas('sections', fn ($q) => $q->where('instructor_id', $user->id)->where('academic_term_id', AcademicTerm::current()?->id))->get()),
        ];
    }

    /** Streams a lecture only if its instructor opened it to visitors. */
    public function previewFile(int $lesson)
    {
        $video = $this->previews()->findOrFail($lesson);
        abort_unless($video->file_path && Storage::exists($video->file_path), 404);

        return response()->file(Storage::path($video->file_path));
    }

    private function previews()
    {
        return Lesson::where('type', 'video')->where('is_preview', true)->with('module.section.course', 'module.section.instructor:id,name')
            ->whereHas('module.section', fn ($q) => $q->where('academic_term_id', AcademicTerm::current()?->id)->whereHas('course', fn ($q) => $q->where('status', 'published')))->orderBy('id');
    }

    private function previewCard(Lesson $video): array
    {
        return $video->only(['id', 'title', 'url', 'has_file', 'duration_minutes']);
    }

    public function departments()
    {
        return ['faculties' => Faculty::with('departments')->get()];
    }

    private function publicInstructor(User $user): array
    {
        return $user->only(['id', 'name', 'name_en', 'portrait_tile', 'photo']) + ['rank' => $user->instructorProfile?->rank, 'department' => $user->instructorProfile?->department?->only(['name', 'name_en'])];
    }

    /** Adds the fee, which is empty while payments are off. */
    private function withFees(Collection $courses): Collection
    {
        return $courses->each(fn ($course) => $course->setAttribute('fee', $this->desk->fee($course->price)));
    }
}
