<?php

namespace App\Console\Commands;

use App\Models\AcademicTerm;
use App\Models\Announcement;
use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\Course;
use App\Models\LessonProgress;
use App\Models\Message;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\PortalNotice;
use App\Services\Registrar;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Gives one new instructor account sections to teach: new sections of their department's demo courses,
 * with seeded students who meet the enrolment rules. Other instructors' sections do not change.
 */
class FillDemoInstructor extends Command
{
    protected $signature = 'demo:fill-instructor {email : The email of an active instructor with no sections} {--student= : Also enrol this student in the last section}';

    protected $description = 'Fill an empty instructor account with demo data (not for production)';

    private const ZONE = 'Asia/Amman';

    private const CLASS_SIZES = [22, 16];

    public function handle(Registrar $registrar): int
    {
        if (app()->isProduction()) {
            return $this->refuse('Demo data is not available in production.');
        }
        $teacher = User::where('email', $this->argument('email'))->where('role', 'instructor')->where('status', 'active')->with('instructorProfile')->first();
        if (! $teacher?->instructorProfile) {
            return $this->refuse('No active instructor account uses this email.');
        }
        if ($teacher->taughtSections()->exists()) {
            return $this->refuse('This account already has sections. Nothing was changed.');
        }
        $guest = $this->option('student') ? User::where('email', $this->option('student'))->where('role', 'student')->first() : null;
        if ($this->option('student') && ! $guest) {
            return $this->refuse('No student account uses this email.');
        }
        $sources = Section::with('course')->where('academic_term_id', AcademicTerm::current()?->id)->whereHas('course', fn ($q) => $q->where('department_id', $teacher->instructorProfile->department_id))
            ->whereHas('modules')->get()->unique('course_id')->sortBy('course.code')->take(2)->values();
        if ($sources->isEmpty()) {
            return $this->refuse('This department has no demo course this term.');
        }

        DB::transaction(function () use ($teacher, $guest, $sources, $registrar) {
            mt_srand($teacher->id);
            $profile = $teacher->instructorProfile;
            $profile->update([
                'rank' => $profile->rank ?: 'أستاذ مساعد', 'office' => $profile->office ?: 'مكتب 214', 'office_hours' => $profile->office_hours ?: 'الأحد والثلاثاء 1:00 - 2:30',
                'bio' => $profile->bio ?: 'يدرّس المواد الأساسية في القسم ويشرف على مشاريع الطلبة.',
            ]);
            foreach ($sources as $i => $source) {
                $section = $this->copySection($source, $teacher, $i);
                $students = $this->roster($section, $registrar, self::CLASS_SIZES[$i], $i === $sources->count() - 1 ? $guest : null);
                $this->attend($section, $students);
                $this->study($section, $students);
                $this->grade($section, $students);
                $this->waiting($section, $students, $guest, $i === 0);
            }
            $this->mail($teacher, $students, $guest);
            $this->propose($teacher);
        });
        $this->info('Done. Every record added is invented.');

        return self::SUCCESS;
    }

    private function refuse(string $reason): int
    {
        $this->error($reason);

        return self::FAILURE;
    }

    /** The late afternoon is free in the demo timetable, so no student gets two classes at once. */
    private function copySection(Section $source, User $teacher, int $index): Section
    {
        $section = Section::create([
            'course_id' => $source->course_id, 'academic_term_id' => $source->academic_term_id, 'instructor_id' => $teacher->id, 'capacity' => 30, 'status' => 'open',
            'number' => Section::where('course_id', $source->course_id)->where('academic_term_id', $source->academic_term_id)->max('number') + 1,
        ]);
        foreach ($source->modules()->with('lessons')->get() as $module) {
            $copy = $section->modules()->create($module->only(['title', 'position']));
            foreach ($module->lessons->whereNull('file_path') as $lesson) {
                $copy->lessons()->create($lesson->only(['title', 'type', 'url', 'body', 'duration_minutes', 'position', 'is_preview']));
            }
        }
        foreach ($source->assessments()->published()->with('questions')->get() as $work) {
            $copy = $section->assessments()->create(collect($work->getAttributes())->only($work->getFillable())->except(['section_id', 'rubric', 'file_types'])->all() + ['rubric' => $work->rubric, 'file_types' => $work->file_types]);
            foreach ($work->questions as $question) {
                $copy->questions()->create($question->only(['type', 'body', 'options', 'correct_answer', 'explanation', 'points', 'position']));
            }
        }
        $start = $source->term->starts_on->copy()->shiftTimezone(self::ZONE);
        $topics = $section->modules()->orderBy('position')->pluck('title');
        for ($week = 0; $week < 15; $week++) {
            foreach ($index === 0 ? [1, 3] : [0, 2] as $day) {
                $begins = $start->copy()->addWeeks($week)->addDays($day)->setTime(16, 0);
                $section->classSessions()->create(['starts_at' => $begins->copy()->utc(), 'ends_at' => $begins->copy()->addMinutes(75)->utc(), 'room' => 'قاعة '.(131 + $index), 'topic' => $topics[min($topics->count() - 1, intdiv($week, 4))]]);
            }
        }
        $notice = new Announcement(['author_id' => $teacher->id, 'section_id' => $section->id, 'title' => 'مراجعة قبل الواجب الثاني', 'body' => 'نخصص آخر ربع ساعة من المحاضرة القادمة لأسئلتكم عن الواجب.']);
        $notice->forceFill(['created_at' => now()->subDays(2), 'updated_at' => now()->subDays(2)])->save();

        return $section;
    }

    /** @return Collection<int, float> student id => usual mark */
    private function roster(Section $section, Registrar $registrar, int $size, ?User $guest): Collection
    {
        // Seeded accounts only. The main demo student keeps the timetable described in the README.
        $pool = User::where('role', 'student')->where('status', 'active')->where('email', 'like', 's___@velmont.test')->orderBy('id')->get()->all();
        for ($i = count($pool) - 1; $i > 0; $i--) {
            $j = mt_rand(0, $i);
            [$pool[$i], $pool[$j]] = [$pool[$j], $pool[$i]];
        }
        $marks = collect();
        foreach (array_filter([$guest, ...$pool]) as $student) {
            if ($marks->count() >= $size) {
                break;
            }
            try {
                $registrar->enroll($student, $section);
            } catch (HttpException $e) {
                // Already took the course, or has not passed its prerequisite.
                throw_if($guest?->is($student), $e);

                continue;
            }
            $usual = $student->enrollments()->whereNotNull('final_score')->avg('final_score') ?? Submission::where('student_id', $student->id)->whereHas('assessment', fn ($q) => $q->where('type', 'exam'))->avg('score');
            $marks[$student->id] = (float) ($usual ?? mt_rand(60, 88));
        }

        return $marks;
    }

    private function attend(Section $section, Collection $students): void
    {
        $rows = [];
        foreach ($section->classSessions()->where('starts_at', '<', now())->get() as $session) {
            foreach ($students as $id => $usual) {
                $roll = mt_rand(1, 1000) / 10;
                $absence = max(1.5, (92 - $usual) * 0.42);
                $status = $roll < $absence ? 'absent' : ($roll < $absence + 5 ? 'late' : 'present');
                $rows[] = ['class_session_id' => $session->id, 'student_id' => $id, 'status' => $status, 'created_at' => $session->starts_at, 'updated_at' => $session->starts_at];
            }
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('attendance_records')->insert($chunk);
        }
    }

    private function study(Section $section, Collection $students): void
    {
        $lessons = $section->modules()->with('lessons')->orderBy('position')->get();
        $rows = [];
        foreach ($students as $id => $usual) {
            foreach ($lessons as $n => $module) {
                foreach ($module->lessons as $lesson) {
                    if (mt_rand(1, 100) > ([96, 85, 45][$n] ?? 5) - (80 - $usual) * 0.8) {
                        continue;
                    }
                    $when = now()->subDays(max(1, 52 - $n * 18 + mt_rand(-8, 8)))->setTime(mt_rand(8, 18), mt_rand(0, 59));
                    $rows[] = ['lesson_id' => $lesson->id, 'student_id' => $id, 'position_seconds' => 0, 'seconds_spent' => (int) ($lesson->duration_minutes * 60 * mt_rand(60, 130) / 100), 'completed_at' => $when, 'created_at' => $when, 'updated_at' => $when];
                }
            }
        }
        LessonProgress::insert($rows);
    }

    private function grade(Section $section, Collection $students): void
    {
        foreach ($section->assessments()->with('questions')->where('due_at', '<', now())->get() as $work) {
            foreach ($students as $id => $usual) {
                if ($work->type !== 'exam' && mt_rand(1, 100) > min(97, $usual + 14)) {
                    continue;
                }
                $when = $work->due_at->copy()->subHours($work->type === 'exam' ? 0 : mt_rand(2, 60));
                $mark = max(25, min(100, (int) round($usual + mt_rand(-10, 10))));
                $answers = $work->questions->map(fn ($q) => [$q, mt_rand(1, 100) <= $usual]);
                $submission = Submission::create([
                    'assessment_id' => $work->id, 'student_id' => $id, 'status' => 'graded', 'submitted_at' => $when, 'graded_by' => $section->instructor_id, 'graded_at' => $when->copy()->addDays(4), 'published_at' => $when->copy()->addDays(4),
                    'score' => $work->type === 'quiz' ? $answers->sum(fn ($a) => $a[1] ? $a[0]->points : 0) : round($mark * $work->max_score / 100),
                    'started_at' => $work->type === 'quiz' ? $when->copy()->subMinutes(mt_rand(3, 9)) : null,
                    ...($work->type === 'assignment' ? ['body' => 'أشرح الفكرة الأساسية ثم أطبقها على مثال، وأناقش النتيجة في النهاية.', 'rubric_scores' => $this->parts($mark), 'feedback' => $mark >= 80 ? 'عمل منظم وواضح.' : 'الفكرة موجودة. وسّع الشرح واذكر الخطوات.'] : []),
                ]);
                foreach ($answers as [$question, $right]) {
                    $submission->answers()->create(['question_id' => $question->id, 'score' => $right ? $question->points : 0, 'answer' => $right ? $question->correct_answer : collect($question->options)->first(fn ($o) => $o !== $question->correct_answer)]);
                }
            }
        }
    }

    /** Work at each stage of grading, and one excuse that needs an answer. */
    private function waiting(Section $section, Collection $students, ?User $guest, bool $excuse): void
    {
        $work = $section->assessments()->where('type', 'assignment')->where('due_at', '>', now())->first();
        if ($work) {
            $ids = $students->keys()->reject(fn ($id) => $id === $guest?->id)->take(9)->values();
            if ($guest && $students->has($guest->id)) {
                $ids->push($guest->id);
            }
            foreach ($ids as $n => $id) {
                $this->handIn($work, $id, $n, $section->instructor_id, $id === $guest?->id);
            }
        }
        if ($excuse && $absent = AttendanceRecord::where('status', 'absent')->whereHas('classSession', fn ($q) => $q->where('section_id', $section->id))->latest('id')->first()) {
            $absent->update(['excuse_text' => 'كان لدي موعد طبي في نفس الوقت، وأستطيع إحضار التقرير.', 'excuse_status' => 'pending']);
        }
    }

    private function handIn(Assessment $work, int $student, int $n, int $teacher, bool $guest): void
    {
        $base = ['assessment_id' => $work->id, 'student_id' => $student, 'submitted_at' => now()->subHours($guest ? 5 : 10 + $n * 9), 'body' => 'طبقت الفكرة على جهاز نستخدمه في المختبر، ووصفت المشكلة ثم الحل وحدوده ومصادره.'];
        if (! $guest && $n < 2) {
            Submission::create($base + ['status' => 'graded', 'score' => [88, 73][$n], 'rubric_scores' => $this->parts([88, 73][$n]), 'feedback' => ['تطبيق واضح. أحسنت اختيار المثال.', 'اذكر مصادرك في النهاية.'][$n], 'graded_by' => $teacher, 'graded_at' => now()->subHours(3)]);
        } elseif (! $guest && $n === 2) {
            Submission::create(['submitted_at' => now()->subDays(4)] + $base + ['status' => 'returned', 'feedback' => 'أضف رسماً للدارة وقيم العناصر.', 'resubmit_by' => $work->due_at, 'graded_by' => $teacher]);
            Submission::create(['body' => $base['body'].' أضفت جدولاً بقيم العناصر.'] + $base + ['attempt' => 2, 'status' => 'submitted']);
        } else {
            Submission::create($base + ['status' => 'submitted']);
        }
    }

    private function parts(int $mark): array
    {
        return [$a = (int) round($mark * 0.5), $b = (int) round($mark * 0.3), $mark - $a - $b];
    }

    private function mail(User $teacher, Collection $students, ?User $guest): void
    {
        $others = $students->keys()->reject(fn ($id) => $id === $guest?->id)->values();
        foreach (array_filter([
            $guest ? [$guest->id, 'مرحباً دكتور، سلّمت الواجب الثاني. هل أضيف نتائج المحاكاة في ملحق؟', 4] : null,
            $others->has(3) ? [$others[3], 'دكتور، هل الكويز الثاني يشمل الوحدة الثالثة؟', 27] : null,
        ]) as [$from, $body, $hours]) {
            $message = new Message(['sender_id' => $from, 'recipient_id' => $teacher->id, 'body' => $body]);
            $message->forceFill(['created_at' => now()->subHours($hours), 'updated_at' => now()->subHours($hours)])->save();
        }
        $teacher->notify(new PortalNotice('تسليمات جديدة بانتظار التصحيح', 'راجع قائمة التصحيح.', '/app/grading'));
    }

    /** One proposal in the Computer Center's queue, for departments where the text fits. */
    private function propose(User $teacher): void
    {
        $department = $teacher->instructorProfile->department;
        if ($department->code !== 'EE' || Course::where('code', 'EE330')->exists()) {
            return;
        }
        Course::create([
            'department_id' => $department->id, 'created_by' => $teacher->id, 'prerequisite_id' => Course::where('code', 'EE240')->value('id'), 'code' => 'EE330', 'name' => 'الأنظمة المدمجة', 'name_en' => 'Embedded Systems', 'credit_hours' => 3, 'status' => 'pending',
            'description' => 'برمجة المتحكمات الدقيقة وربطها بالحساسات والمحركات، مع مشروع عملي في المختبر.',
        ]);
    }
}
