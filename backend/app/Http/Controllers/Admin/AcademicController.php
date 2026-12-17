<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\AuditLog;
use App\Models\Course;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Faculty;
use App\Models\Section;
use App\Models\User;
use App\Notifications\PortalNotice;
use App\Services\Registrar;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AcademicController extends Controller
{
    public function structure()
    {
        return [
            'default_scale' => Course::DEFAULT_SCALE,
            'faculties' => Faculty::with(['departments' => fn ($q) => $q->withCount('courses', 'students')])->orderBy('name')->get(),
            'terms' => AcademicTerm::withCount('sections')->latest('starts_on')->get(),
            'instructors' => User::active()->where('role', 'instructor')->orderBy('name')->get(['id', 'name']),
        ];
    }

    public function saveFaculty(Request $request, ?Faculty $faculty = null)
    {
        $faculty = $faculty?->exists ? $faculty : new Faculty;

        return $this->store($faculty, $request->validate([
            'code' => ['required', 'string', 'max:12', Rule::unique('faculties')->ignore($faculty->id)], 'name' => 'required|string|max:150', 'name_en' => 'required|string|max:150',
        ]), 'faculty');
    }

    public function destroyFaculty(Faculty $faculty)
    {
        abort_if($faculty->departments()->exists(), 422, __('portal.in_use'));
        AuditLog::record('faculty.deleted', $faculty, $faculty->only(['code', 'name']));
        $faculty->delete();

        return $this->message('deleted');
    }

    public function saveDepartment(Request $request, ?Department $department = null)
    {
        $department = $department?->exists ? $department : new Department;
        $data = $request->validate([
            'code' => ['required', 'string', 'max:12', Rule::unique('departments')->ignore($department->id)], 'name' => 'required|string|max:150', 'name_en' => 'required|string|max:150',
            'faculty_id' => 'required|exists:faculties,id', 'degree_hours' => 'nullable|integer|between:30,260',
        ]);

        return $this->store($department, $data, 'department');
    }

    public function destroyDepartment(Department $department)
    {
        abort_if($department->courses()->exists() || $department->students()->exists() || DB::table('instructor_profiles')->where('department_id', $department->id)->exists(), 422, __('portal.in_use'));
        AuditLog::record('department.deleted', $department, $department->only(['code', 'name']));
        $department->delete();

        return $this->message('deleted');
    }

    public function saveTerm(Request $request, ?AcademicTerm $term = null)
    {
        $term = $term?->exists ? $term : new AcademicTerm;
        $data = $request->validate([
            'name' => 'required|string|max:120', 'name_en' => 'required|string|max:120', 'starts_on' => 'required|date', 'ends_on' => 'required|date|after:starts_on',
            'is_current' => 'boolean', 'enrollment_open' => 'boolean',
        ]);

        return DB::transaction(function () use ($term, $data) {
            if ($data['is_current'] ?? false) {
                AcademicTerm::where('id', '!=', $term->id ?? 0)->update(['is_current' => false, 'enrollment_open' => false]);
            }

            return $this->store($term, array_filter($data, fn ($v) => $v !== null), 'term');
        });
    }

    public function courses(Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:80', 'status' => 'nullable|in:draft,pending,published,archived']);

        return ['courses' => Course::with('department:id,name,name_en', 'prerequisite:id,code', 'creator:id,name')->withCount('sections')
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['search'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->where('name', 'like', "%$s%")->orWhere('name_en', 'like', "%$s%")->orWhere('code', 'like', "%$s%")))
            ->orderByRaw("status = 'pending' desc")->orderBy('code')->get()->makeVisible(['price', 'grade_scale'])];
    }

    public function saveCourse(Request $request, ?Course $course = null)
    {
        $course = $course?->exists ? $course : new Course(['created_by' => $request->user()->id]);
        $before = $course->status;
        $data = $request->validate([
            'department_id' => ['required', 'exists:departments,id'], 'code' => ['required', 'string', 'max:20', Rule::unique('courses')->ignore($course->id)],
            'name' => 'required|string|max:150', 'name_en' => 'required|string|max:150', 'description' => 'required|string|max:3000', 'description_en' => 'nullable|string|max:3000', 'credit_hours' => 'required|integer|between:1,6', 'price' => 'nullable|numeric|decimal:0,2|between:0,9999',
            'prerequisite_id' => ['nullable', 'exists:courses,id', Rule::notIn([$course->id ?? 0])], 'status' => 'required|in:draft,pending,published,archived',
            'absence_limit' => 'sometimes|required|integer|between:1,100', 'grade_scale' => 'sometimes|required|array|min:2',
            'grade_scale.*.letter' => 'required|string|max:3|distinct', 'grade_scale.*.min' => 'required|numeric|between:0,100|distinct', 'grade_scale.*.points' => 'required|numeric|between:0,4',
        ]);
        $data['price'] = $data['price'] ?? 0;
        if (isset($data['grade_scale'])) {
            $data['grade_scale'] = collect($data['grade_scale'])->map(fn ($b) => ['letter' => $b['letter'], 'min' => (float) $b['min'], 'points' => (float) $b['points']])->sortByDesc('min')->values()->all();
            abort_if(end($data['grade_scale'])['min'] > 0, 422, __('portal.scale_needs_zero'));
        }
        $response = $this->store($course, $data, 'course');
        if ($before === 'pending' && in_array($course->status, ['published', 'draft'])) {
            $course->creator?->notify(new PortalNotice(__("portal.notice.course_$course->status"), $course->name));
        }

        return $response;
    }

    public function dashboard(Request $request)
    {
        $viewer = $request->user();
        $term = AcademicTerm::current();
        $pending = $viewer->permitted('accounts')
            ? User::where('role', 'instructor')->where('status', 'pending')->where('is_deleted', false)
                ->oldest()->limit(10)->get(['id', 'name', 'created_at'])
                ->map(fn ($account) => [
                    'kind' => 'account', 'person' => $account->name, 'since' => $account->created_at,
                    'path' => '/app/users?role=instructor&status=pending',
                ])->all()
            : [];
        $proposals = $viewer->permitted('courses')
            ? Course::where('status', 'pending')->oldest()->limit(10)->get(['id', 'name', 'name_en', 'code', 'created_at'])
                ->map(fn ($course) => [
                    'kind' => 'course', 'name' => $course->name, 'name_en' => $course->name_en,
                    'code' => $course->code, 'since' => $course->created_at, 'path' => '/app/courses?status=pending',
                ])->all()
            : [];

        return [
            'term' => $term,
            'decisions' => $pending || $proposals
                ? collect([...$pending, ...$proposals])->sortBy('since')->values()
                : (! $term && $viewer->permitted('courses') ? [['kind' => 'no_term', 'path' => '/app/structure']] : []),
        ];
    }

    public function sections(Request $request)
    {
        $term = $request->integer('term') ?: AcademicTerm::current()?->id;

        return ['term_id' => $term, 'sections' => Section::with('course:id,code,name,name_en', 'instructor:id,name', 'term:id,name,name_en')->where('academic_term_id', $term)
            ->withCount(['enrollments as enrolled_count' => fn ($q) => $q->where('status', '!=', 'withdrawn')])->get()->sortBy('course.code')->values()];
    }

    public function saveSection(Request $request, ?Section $section = null)
    {
        $section = $section?->exists ? $section : new Section;
        $data = $request->validate([
            'course_id' => ['required', Rule::exists('courses', 'id')->where('status', 'published')], 'academic_term_id' => 'required|exists:academic_terms,id',
            'instructor_id' => ['required', Rule::exists('users', 'id')->where('role', 'instructor')->where('status', 'active')->where('is_deleted', 0)],
            'number' => ['required', 'integer', 'between:1,99', Rule::unique('sections')->where('course_id', $request->input('course_id'))->where('academic_term_id', $request->input('academic_term_id'))->ignore($section->id)],
            'capacity' => 'required|integer|between:1,500', 'status' => 'required|in:open,closed',
        ]);
        if ($section->exists && $section->enrollments()->exists()) {
            unset($data['course_id'], $data['academic_term_id']);
        }

        return $this->store($section, $data, 'section');
    }

    public function enrollments(Request $request, Section $section)
    {
        $search = $request->string('search')->trim()->value();

        return [
            'enrollments' => $section->enrollments()->with('student:id,name,email', 'student.studentProfile:id,user_id,student_number')->latest('id')->get(),
            'matches' => $search === '' ? [] : User::active()->where('role', 'student')
                ->where(fn ($q) => $q->where('name', 'like', "%$search%")->orWhereHas('studentProfile', fn ($q) => $q->where('student_number', 'like', "%$search%")))
                ->whereDoesntHave('enrollments', fn ($q) => $q->where('section_id', $section->id)->where('status', '!=', 'withdrawn'))->with('studentProfile:id,user_id,student_number')->take(8)->get(['id', 'name']),
        ];
    }

    public function enroll(Request $request, Section $section, Registrar $registrar)
    {
        $data = $request->validate(['student_id' => ['required', Rule::exists('users', 'id')->where('role', 'student')->where('is_deleted', 0)->where('status', 'active')]]);
        $enrollment = $registrar->enroll(User::find($data['student_id']), $section);
        AuditLog::record('enrollment.created', $enrollment, null, $enrollment->only(['student_id', 'section_id']));

        return $this->message('saved', [], 201);
    }

    public function withdraw(Enrollment $enrollment)
    {
        abort_unless($enrollment->status === 'enrolled', 422, __('portal.forbidden'));
        $enrollment->update(['status' => 'withdrawn']);
        AuditLog::record('enrollment.withdrawn', $enrollment, ['status' => 'enrolled'], ['status' => 'withdrawn']);

        return $this->message('saved');
    }

    private function store($model, array $data, string $name)
    {
        $before = $model->exists ? array_intersect_key($model->getAttributes(), $data) : null;
        $created = ! $model->exists;
        $model->fill($data)->save();
        AuditLog::record($name.($created ? '.created' : '.updated'), $model, $before, array_intersect_key($model->getAttributes(), $data));

        return $this->message('saved', [$name => $model], $created ? 201 : 200);
    }
}
