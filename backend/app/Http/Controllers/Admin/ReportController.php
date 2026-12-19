<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use App\Services\DecisionList;
use App\Services\PaymentDesk;
use App\Services\SectionAnalytics;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class ReportController extends Controller
{
    /** Totals are for every member. Decisions and activity appear only with the matching permission. */
    public function dashboard(Request $request, SectionAnalytics $analytics, DecisionList $decisions, PaymentDesk $payments)
    {
        $me = $request->user();
        $term = AcademicTerm::current();
        $courses = $this->courses($term, $analytics);
        $active = Enrollment::where('status', 'enrolled')->whereHas('section', fn ($q) => $q->where('academic_term_id', $term?->id));

        return [
            'term' => $term,
            'totals' => [
                'users' => User::where('is_deleted', false)->count(),
                ...($me->permitted('payments') ? ['revenue' => $this->revenue($payments)] : []),
                'students' => User::active()->where('role', 'student')->count(), 'instructors' => User::active()->where('role', 'instructor')->count(),
                'sections' => $courses->count(), 'enrollments' => (clone $active)->count(), 'attendance' => round($courses->avg('attendance') ?? 0, 1), 'average' => round($courses->whereNotNull('average')->avg('average') ?? 0, 1),
            ],
            'decisions' => $decisions->build($me),
            'top_courses' => $courses->sortByDesc('students')->take(6)->values(),
            'faculties' => $this->faculties($term),
            'trend' => AcademicTerm::orderBy('starts_on')->get()->map(fn ($t) => ['name' => $t->name, 'name_en' => $t->name_en, 'enrollments' => Enrollment::where('status', '!=', 'withdrawn')->whereHas('section', fn ($q) => $q->where('academic_term_id', $t->id))->count()]),
            'weekly_attendance' => $this->weeklyAttendance($term),
            'audit' => $me->permitted('audit') ? AuditLog::with('actor:id,name')->latest('created_at')->latest('id')->take(6)->get() : [],
        ];
    }

    /** JSON for the screen, or a UTF-8 CSV with ?format=csv. */
    public function show(Request $request, string $report, SectionAnalytics $analytics)
    {
        // This report lists names and emails, so it also needs the accounts permission.
        abort_if($report === 'users' && ! $request->user()->permitted('accounts'), 403, __('portal.forbidden'));
        $term = AcademicTerm::find($request->integer('term')) ?? AcademicTerm::current();
        $rows = match ($report) {
            'courses' => $this->courses($term, $analytics)->map(fn ($r) => collect($r)->except('id')->all()),
            'outcomes' => $this->outcomes($term),
            'faculties' => $this->faculties($term),
            'users' => User::with('studentProfile.department', 'instructorProfile.department')->orderBy('role')->orderBy('name')->get()->map(fn ($u) => [
                'name' => $u->name, 'email' => $u->email, 'role' => $u->role, 'status' => $u->status,
                'department' => ($u->studentProfile ?? $u->instructorProfile)?->department?->name, 'number' => $u->studentProfile?->student_number,
            ]),
            default => abort(404),
        };
        if ($request->query('format') !== 'csv') {
            return ['rows' => $rows->values(), 'term' => $term?->only(['id', 'name', 'name_en'])];
        }
        AuditLog::record('report.exported', null, null, ['report' => $report]);

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, array_keys($rows->first() ?? []));
            foreach ($rows as $row) {
                // A leading =, +, - or @ would run as a formula in a spreadsheet.
                fputcsv($out, array_map(fn ($v) => is_string($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'$v" : $v, $row));
            }
            fclose($out);
        }, "$report.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function audit(Request $request)
    {
        $filter = $request->validate(['action' => 'nullable|string|max:40'])['action'] ?? null;

        return AuditLog::with('actor:id,name')->when($filter, fn ($q) => $q->where('action', 'like', "$filter%"))->latest('created_at')->latest('id')->paginate($this->pageSize($request, 25));
    }

    private function revenue(PaymentDesk $payments): Collection
    {
        return Payment::where('status', 'paid')
            ->selectRaw('currency, sum(amount) as amount')
            ->groupBy('currency')->orderBy('currency')->toBase()->get()
            ->map(fn ($row) => ['currency' => $row->currency, 'amount' => (float) $row->amount])
            ->whenEmpty(fn (Collection $totals) => $totals->push(['currency' => $payments->currency(), 'amount' => 0]));
    }

    private function courses(?AcademicTerm $term, SectionAnalytics $analytics): Collection
    {
        $sections = Section::with('course', 'instructor', 'term')->where('academic_term_id', $term?->id)->get();
        $analytics->prepare($sections);
        $ratings = request()->user()->permitted('reviews') ? $analytics->ratings() : null;

        return $sections->map(function ($s) use ($analytics, $ratings) {
            $students = $analytics->students($s);
            $finals = $students->whereNotNull('final_score');
            $average = $finals->isNotEmpty() ? $finals->avg('final_score') : $students->whereNotNull('grade')->avg('grade');

            return [
                'id' => $s->id, 'code' => $s->course->code, 'name' => $s->course->name, 'name_en' => $s->course->name_en, 'instructor' => $s->instructor->name, 'students' => $students->count(), 'capacity' => $s->capacity,
                'average' => $average !== null ? round($average, 1) : null, 'attendance' => ($rate = $students->pluck('attendance.rate')->filter()->avg()) !== null ? round($rate, 1) : null,
                'progress' => round($students->avg('progress') ?? 0), 'attention' => $students->where('risk.level', 'high')->count(),
            ] + ($ratings ? ['rating' => $ratings->get("$s->instructor_id-$s->course_id")] : []);
        })->sortBy('code')->values();
    }

    private function outcomes(?AcademicTerm $term): Collection
    {
        return Section::with('course')->where('academic_term_id', $term?->id)->with(['enrollments' => fn ($q) => $q->whereNotNull('final_score')])->get()
            ->filter(fn ($s) => $s->enrollments->isNotEmpty())->map(fn ($s) => [
                'code' => $s->course->code, 'name' => $s->course->name, 'name_en' => $s->course->name_en, 'graded' => $s->enrollments->count(), 'average' => round($s->enrollments->avg('final_score'), 1),
                'passed' => $passed = $s->enrollments->filter(fn ($e) => $s->course->passes($e->final_score))->count(), 'pass_rate' => round($passed / $s->enrollments->count() * 100, 1),
            ])->sortBy('code')->values();
    }

    private function faculties(?AcademicTerm $term): Collection
    {
        return Enrollment::where('enrollments.status', '!=', 'withdrawn')->join('sections', 'sections.id', '=', 'enrollments.section_id')->join('courses', 'courses.id', '=', 'sections.course_id')
            ->join('departments as d', 'd.id', '=', 'courses.department_id')->join('faculties as f', 'f.id', '=', 'd.faculty_id')->where('academic_term_id', $term?->id)
            ->selectRaw('f.name, f.name_en, count(*) as enrollments, count(distinct student_id) as students')->groupBy('f.id', 'f.name', 'f.name_en')->orderByDesc('enrollments')->get()
            ->map(fn ($r) => ['name' => $r->name, 'name_en' => $r->name_en, 'enrollments' => (int) $r->enrollments, 'students' => (int) $r->students]);
    }

    private function weeklyAttendance(?AcademicTerm $term): Collection
    {
        // Counted per meeting by the database; only the week number is worked out here.
        return AttendanceRecord::join('class_sessions', 'class_sessions.id', '=', 'attendance_records.class_session_id')->join('sections', 'sections.id', '=', 'class_sessions.section_id')
            ->where('academic_term_id', $term?->id)->where('attendance_records.status', '!=', 'excused')
            ->selectRaw("class_sessions.starts_at, count(*) as total, sum(attendance_records.status != 'absent') as came")->groupBy('class_sessions.id', 'class_sessions.starts_at')->toBase()->get()
            ->groupBy(fn ($r) => intdiv((int) $term->starts_on->diffInDays($r->starts_at), 7) + 1)->sortKeys()
            ->map(fn ($rows, $week) => ['week' => $week, 'rate' => round($rows->sum('came') / $rows->sum('total') * 100, 1)])->values();
    }
}
