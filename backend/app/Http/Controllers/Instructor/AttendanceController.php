<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\ClassSession;
use App\Models\Section;
use App\Notifications\PortalNotice;
use App\Services\AcademicRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AttendanceController extends Controller
{
    public function index(Section $section, AcademicRecord $record)
    {
        $this->authorize('manage', $section);
        $summary = $record->attendance($section);

        return [
            'limit' => $section->course->absence_limit,
            'sessions' => $section->classSessions()->withCount(['records', 'records as absent_count' => fn ($q) => $q->where('status', 'absent')])->get(),
            'students' => $section->students()->orderBy('name')->get()->map(fn ($s) => $s->only(['id', 'name']) + ['summary' => $summary->get($s->id)]),
            'excuses' => AttendanceRecord::with('student:id,name', 'classSession:id,starts_at')->where('excuse_status', 'pending')
                ->whereHas('classSession', fn ($q) => $q->where('section_id', $section->id))->get()->map(fn ($r) => $r->toArray() + ['has_file' => (bool) $r->excuse_file]),
        ];
    }

    public function store(Request $request, Section $section)
    {
        $this->authorize('manage', $section);
        $data = $request->validate(['starts_at' => 'required|date', 'ends_at' => 'required|date|after:starts_at', 'room' => 'nullable|string|max:60', 'topic' => 'nullable|string|max:190']);
        $start = $request->date('starts_at')->utc();
        $end = $request->date('ends_at')->utc();
        $overlaps = $section->classSessions()->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
        abort_if($overlaps, 422, __('validation.unique', ['attribute' => __('validation.attributes.starts_at')]));
        $section->classSessions()->create(['starts_at' => $start, 'ends_at' => $end] + $data);

        return $this->message('saved', [], 201);
    }

    public function show(ClassSession $classSession)
    {
        $this->authorize('manage', $classSession->section);
        $records = $classSession->records->keyBy('student_id');

        return [
            'session' => $classSession->only(['id', 'section_id', 'starts_at', 'ends_at', 'room', 'topic']),
            'students' => $classSession->section->students()->with('studentProfile:id,user_id,student_number')->orderBy('name')->get()
                ->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'student_number' => $s->studentProfile?->student_number, 'status' => $records->get($s->id)?->status]),
        ];
    }

    public function update(Request $request, ClassSession $classSession)
    {
        $this->authorize('manage', $classSession->section);
        $data = $request->validate(['topic' => 'nullable|string|max:190', 'records' => 'required|array', 'records.*' => 'required|in:present,late,absent,excused']);
        $allowed = $classSession->section->students()->pluck('users.id');
        abort_if(collect(array_keys($data['records']))->diff($allowed)->isNotEmpty(), 404);
        DB::transaction(function () use ($classSession, $data) {
            if (array_key_exists('topic', $data)) {
                $classSession->update(['topic' => $data['topic']]);
            }
            foreach ($data['records'] as $studentId => $status) {
                $classSession->records()->updateOrCreate(['student_id' => $studentId], ['status' => $status]);
            }
        });

        return $this->message('saved');
    }

    public function excuse(Request $request, AttendanceRecord $record)
    {
        $this->authorize('manage', $record->classSession->section);
        $decision = $request->validate(['decision' => 'required|in:accepted,rejected'])['decision'];
        $resolved = DB::transaction(function () use ($record, $decision) {
            $locked = AttendanceRecord::query()->lockForUpdate()->findOrFail($record->id);
            abort_unless($locked->excuse_status === 'pending', 422, __('portal.forbidden'));
            $locked->update(['excuse_status' => $decision] + ($decision === 'accepted' ? ['status' => 'excused'] : []));

            return $locked->load('student', 'classSession.section.course');
        });
        $resolved->student->notify(new PortalNotice(__("portal.notice.excuse_$decision"), $resolved->classSession->section->course->name, '/app/attendance'));

        return $this->message('saved');
    }

    public function file(AttendanceRecord $record)
    {
        $this->authorize('manage', $record->classSession->section);
        abort_unless($record->excuse_file && Storage::exists($record->excuse_file), 404);

        return Storage::download($record->excuse_file);
    }
}
