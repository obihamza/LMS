<?php

namespace Database\Seeders;

use App\Models\AcademicTerm;
use App\Models\Announcement;
use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\Course;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Faculty;
use App\Models\Message;
use App\Models\Review;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/**
 * Fills the fictional Velmont University with linked demo records.
 * The random seed is fixed, and every date is relative to the day you run it.
 */
class DatabaseSeeder extends Seeder
{
    /** Demo sign-in for every seeded account. Local use only. */
    public const DEMO_PASSWORD = 'Velmont#2026';

    private const ZONE = 'Asia/Amman';

    protected array $catalogue;

    protected array $sources;

    private array $departments = [];

    private array $instructors = [];

    protected array $students = [];

    protected array $ability = [];

    private string $password;

    public function run(): void
    {
        mt_srand(2026);
        $this->catalogue = require __DIR__.'/data/courses.php';
        $this->sources = require __DIR__.'/data/sources.php';
        $this->password = Hash::make(self::DEMO_PASSWORD);

        DB::transaction(function () {
            $this->seedDepartments();
            $this->seedPeople();
            $courses = $this->seedCourses();
            [$current, $past] = $this->seedTerms();
            $this->seedPastTerms($past, $courses);
            $sections = $this->seedCurrentTerm($current, $courses);
            $this->seedCommunication($sections);
            $this->call(CatalogLocalizationSeeder::class);
        });
    }

    private function seedDepartments(): void
    {
        $tree = [
            ['FIT', 'كلية تكنولوجيا المعلومات', 'Faculty of Information Technology', [
                ['CS', 'علم الحاسوب', 'Computer Science'], ['SE', 'هندسة البرمجيات', 'Software Engineering'],
            ]],
            ['FEN', 'كلية الهندسة', 'Faculty of Engineering', [
                ['EE', 'الهندسة الكهربائية', 'Electrical Engineering'], ['CE', 'الهندسة المدنية', 'Civil Engineering'],
            ]],
            ['FBA', 'كلية الأعمال', 'Faculty of Business', [
                ['MG', 'إدارة الأعمال', 'Business Administration'], ['AC', 'المحاسبة', 'Accounting'],
            ]],
            ['FAS', 'كلية الآداب والعلوم', 'Faculty of Arts and Sciences', [
                ['MA', 'الرياضيات', 'Mathematics'], ['EN', 'اللغة الإنجليزية', 'English Language'],
            ]],
        ];

        foreach ($tree as [$code, $name, $nameEn, $children]) {
            $faculty = Faculty::create(['code' => $code, 'name' => $name, 'name_en' => $nameEn]);
            foreach ($children as [$childCode, $childName, $childNameEn]) {
                $this->departments[$childCode] = Department::create([
                    'faculty_id' => $faculty->id, 'code' => $childCode, 'name' => $childName, 'name_en' => $childNameEn,
                    'degree_hours' => in_array($code, ['FEN']) ? 160 : 132,
                ]);
            }
        }
    }

    private function seedPeople(): void
    {
        User::create(['name' => 'رنا العبدالله', 'email' => 'admin@velmont.test', 'password' => $this->password, 'role' => 'admin', 'permissions' => User::PERMISSIONS, 'phone' => '06-555-0100']);
        User::create(['name' => 'محمد الدباس', 'email' => 'registrar@velmont.test', 'password' => $this->password, 'role' => 'admin', 'permissions' => ['courses', 'enrollment', 'reports'], 'phone' => '06-555-0101']);
        User::create(['name' => 'هنا العلي', 'email' => 'support@velmont.test', 'password' => $this->password, 'role' => 'admin', 'permissions' => ['accounts', 'announcements'], 'phone' => '06-555-0102']);

        $staff = [
            ['د. سامر الخطيب', 'instructor', 'CS', 'أستاذ مشارك', 'هياكل البيانات وتصميم الخوارزميات'],
            ['د. لينا حداد', 'lina.haddad', 'CS', 'أستاذ مساعد', 'قواعد البيانات واسترجاع المعلومات'],
            ['د. مروان زيدان', 'marwan.zidan', 'SE', 'أستاذ', 'هندسة المتطلبات وجودة البرمجيات'],
            ['د. هبة قاسم', 'hiba.qasem', 'SE', 'محاضر', 'تطوير الويب وإمكانية الوصول'],
            ['د. طارق النجار', 'tareq.najjar', 'EE', 'أستاذ مشارك', 'الأنظمة الرقمية والمدمجة'],
            ['د. عمر الشريف', 'omar.sharif', 'CE', 'أستاذ مساعد', 'ميكانيكا الإنشاءات'],
            ['د. نادية منصور', 'nadia.mansour', 'MG', 'أستاذ مشارك', 'السلوك التنظيمي والقيادة'],
            ['د. باسل عودة', 'basel.odeh', 'MG', 'محاضر', 'التسويق الرقمي'],
            ['د. ريم الصالح', 'reem.saleh', 'AC', 'أستاذ مساعد', 'المحاسبة الإدارية'],
            ['د. فادي جبر', 'fadi.jaber', 'MA', 'أستاذ', 'التحليل الرياضي'],
            ['د. سلمى درويش', 'salma.darwish', 'MA', 'أستاذ مساعد', 'الإحصاء التطبيقي'],
            ['د. كارين سمعان', 'karin.samaan', 'EN', 'محاضر', 'الكتابة الأكاديمية'],
        ];
        foreach ($staff as $i => [$name, $mail, $dept, $rank, $field]) {
            $user = User::create(['name' => $name, 'email' => "$mail@velmont.test", 'password' => $this->password, 'role' => 'instructor', 'phone' => '06-555-0'.(201 + $i)]);
            $user->instructorProfile()->create([
                'department_id' => $this->departments[$dept]->id, 'rank' => $rank, 'office' => 'مكتب '.(110 + $i * 7),
                'office_hours' => $i % 2 ? 'الإثنين والأربعاء 12:00 - 1:30' : 'الأحد والثلاثاء 11:00 - 12:30',
                'bio' => "اهتماماته البحثية: $field.",
            ]);
            $this->instructors[$dept][] = $user;
        }

        foreach ([['أنس البكري', 'anas.bakri', 'CS', 'محاضر'], ['دانا رشيد', 'dana.rashid', 'MG', 'أستاذ مساعد']] as [$name, $mail, $dept, $rank]) {
            $request = User::create(['name' => $name, 'email' => "$mail@velmont.test", 'password' => $this->password, 'role' => 'instructor', 'status' => 'pending']);
            $request->forceFill(['created_at' => now()->subDays($dept === 'CS' ? 5 : 2)])->save();
            $request->instructorProfile()->create(['department_id' => $this->departments[$dept]->id, 'rank' => $rank]);
        }

        $female = ['سارة', 'ليان', 'نور', 'جنى', 'رهف', 'تالا', 'ملك', 'هديل', 'دانا', 'آية', 'مريم', 'روان', 'شهد', 'لمى', 'زينة'];
        $male = ['أحمد', 'يزن', 'عمر', 'كرم', 'خالد', 'زيد', 'حمزة', 'ليث', 'محمود', 'يوسف', 'آدم', 'قصي', 'فارس', 'راشد', 'إياد'];
        $family = ['المصري', 'الحسن', 'الزعبي', 'عبيدات', 'الطراونة', 'شاهين', 'الكيلاني', 'حمدان', 'العمري', 'سليمان', 'الرفاعي', 'ناصر', 'خليل', 'بركات', 'الحوراني', 'مراد'];
        $codes = array_keys($this->departments);

        for ($i = 0; $i < 120; $i++) {
            $isFemale = $i === 0 || mt_rand(0, 1);
            $first = $isFemale ? $female[$i % 15] : $male[$i % 15];
            $dept = $i === 0 ? 'CS' : $codes[mt_rand(0, 7)];
            $level = $i === 0 || mt_rand(1, 10) > 3 ? 2 : 1;
            $year = now()->year - $level + 1;
            $user = User::create([
                'name' => $first.' '.$family[($i * 7) % 16],
                'email' => $i === 0 ? 'student@velmont.test' : sprintf('s%03d@velmont.test', $i),
                'password' => $this->password, 'role' => 'student', 'phone' => sprintf('07-9555-%04d', $i),
            ]);
            $user->studentProfile()->create([
                'department_id' => $this->departments[$dept]->id, 'student_number' => $year.sprintf('%04d', $i + 1), 'level' => $level,
                'gender' => $isFemale ? 'female' : 'male', 'target_gpa' => $i === 0 ? 3.6 : null,
            ]);
            $this->students[] = ['user' => $user, 'level' => $level, 'faculty' => $this->departments[$dept]->faculty_id];
            $this->ability[$user->id] = $i === 0 ? 84 : max(42, min(97, $this->gaussian(75, 11)));
        }
    }

    /** @return array<string, Course> */
    private function seedCourses(): array
    {
        $courses = [];
        foreach ($this->catalogue as $code => [$dept, $name, $nameEn, $hours, $prerequisite, $description]) {
            $courses[$code] = Course::create([
                'department_id' => $this->departments[$dept]->id, 'created_by' => $this->instructors[$dept][0]->id,
                'prerequisite_id' => $prerequisite ? $courses[$prerequisite]->id : null, 'code' => $code, 'name' => $name,
                'name_en' => $nameEn, 'description' => $description, 'credit_hours' => $hours, 'status' => 'published',
            ]);
        }

        Course::create([
            'department_id' => $this->departments['CS']->id, 'created_by' => $this->instructors['CS'][0]->id, 'prerequisite_id' => $courses['CS201']->id,
            'code' => 'CS330', 'name' => 'نظم التشغيل', 'name_en' => 'Operating Systems', 'credit_hours' => 3, 'status' => 'pending',
            'description' => 'إدارة العمليات والذاكرة والملفات، مع مختبرات على نظام لينكس.',
        ]);

        return $courses;
    }

    private function seedTerms(): array
    {
        $start = now(self::ZONE)->startOfWeek(Carbon::SUNDAY)->subWeeks(10);
        $year = $start->year;
        $make = fn ($name, $nameEn, $from, $to, $current = false) => AcademicTerm::create([
            'name' => $name, 'name_en' => $nameEn, 'starts_on' => $from->toDateString(), 'ends_on' => $to->toDateString(),
            'is_current' => $current, 'enrollment_open' => $current,
        ]);

        $past = [
            $make('الفصل الأول '.($year - 1).'/'.$year, 'First Semester '.($year - 1).'/'.$year, $start->copy()->subWeeks(52), $start->copy()->subWeeks(36)),
            $make('الفصل الثاني '.($year - 1).'/'.$year, 'Second Semester '.($year - 1).'/'.$year, $start->copy()->subWeeks(33), $start->copy()->subWeeks(17)),
        ];

        return [$make("الفصل الأول $year/".($year + 1), "First Semester $year/".($year + 1), $start, $start->copy()->addWeeks(16)->subDay(), true), $past];
    }

    /** Earlier terms carry only what the transcript needs: approved marks and reviews. */
    private function seedPastTerms(array $terms, array $courses): void
    {
        $comments = [
            3 => ['المحتوى جيد لكنه يحتاج وقتاً أطول للمراجعة.', 'الواجبات متقاربة المواعيد، خاصة في آخر الفصل.', 'أتمنى زيادة عدد التمارين المحلولة.', 'بعض المحاضرات سريعة على من يدرس المادة لأول مرة.', 'الامتحان النهائي كان أصعب من أمثلة المحاضرات.'],
            4 => ['المادة مفيدة وترتيب الوحدات منطقي.', 'الأمثلة قريبة من الواقع وسهّلت الفهم.', 'استفدت من الملاحظات على الواجب الأول أكثر من المحاضرات.', 'مساق متوازن بين النظري والعملي.', 'الكويزات القصيرة ساعدتني على المتابعة أولاً بأول.', 'الشرح جيد، وكنت أفضّل مشروعاً بدل الواجب الأخير.'],
            5 => ['شرح واضح من أول محاضرة إلى آخرها.', 'يرد المدرّس على الأسئلة بسرعة.', 'من أفضل المساقات التي درستها.', 'معايير التصحيح معلنة، فعرفت سبب كل علامة.', 'القراءات قصيرة ومركزة.', 'التمارين تشبه ما طُلب منا في الامتحان.'],
        ];
        $used = [];
        // Introductory courses first, so nobody passes a course before its prerequisite.
        $pools = [
            ['CS101', 'EE110', 'CE120', 'MG101', 'AC101', 'MA101', 'EN101'],
            ['CS201', 'CS220', 'SE210', 'SE230', 'EE240', 'MG230', 'AC220', 'MA210', 'EN210'],
        ];

        foreach ($terms as $t => $term) {
            $sections = [];
            foreach ($pools[$t] as $code) {
                $sections[$code] = $this->makeSection($courses[$code], $term, 60, 'closed');
            }
            foreach ($this->students as $student) {
                if ($student['level'] < 2) {
                    continue;
                }
                $userId = $student['user']->id;
                $isDemo = $userId === $this->students[0]['user']->id;
                $picked = $isDemo ? [['CS101', 'MG101', 'AC101', 'MA101', 'EN101'], ['SE210', 'MG230', 'AC220']][$t] : $this->pickCourses($student, $this->eligible($userId, $pools[$t]), $t === 0 ? 5 : 3);
                foreach ($picked as $code) {
                    $enrollment = Enrollment::create([
                        'student_id' => $userId, 'section_id' => $sections[$code]->id, 'status' => 'completed',
                        'final_score' => round(max(35, min(99, $this->gaussian($this->ability[$userId], 6))), 1),
                        'finalized_at' => $term->ends_on,
                    ]);
                    $this->passed[$userId][$code] = $enrollment->final_score >= 50;
                    if (mt_rand(1, 100) <= 45) {
                        // Each comment fits its rating and appears once per course. The rest rate without writing.
                        $rating = mt_rand(3, 5);
                        $comment = $comments[$rating][mt_rand(0, count($comments[$rating]) - 1)];
                        $key = $enrollment->section_id.$comment;
                        $at = $term->ends_on->copy()->addDays(mt_rand(0, 9))->addHours(mt_rand(8, 22));
                        Review::create([
                            'enrollment_id' => $enrollment->id, 'course_rating' => $rating, 'instructor_rating' => mt_rand(3, 5),
                            'comment' => isset($used[$key]) ? null : $comment, 'created_at' => $at, 'updated_at' => $at,
                        ]);
                        $used[$key] = true;
                    }
                }
            }
        }
    }

    private array $passed = [];

    /** @return array<string, Section> */
    private function seedCurrentTerm(AcademicTerm $term, array $courses): array
    {
        $start = Carbon::parse($term->starts_on->toDateString(), self::ZONE);
        $slots = [[8, 30], [10, 0], [11, 30], [13, 0], [14, 30]];
        $sections = [];
        $slotOf = [];
        foreach (array_keys($courses) as $i => $code) {
            $sections[$code] = $this->makeSection($courses[$code], $term, 60);
            $slotOf[$code] = $i % 10;
        }

        $roster = [];
        foreach ($this->students as $index => $student) {
            $available = $this->eligible($student['user']->id, array_keys($courses));
            $picked = $index === 0 ? ['CS201', 'CS220', 'SE230', 'MA210', 'EN210'] : $this->pickCourses($student, $available, 5);
            $used = [];
            foreach ($picked as $code) {
                if (in_array($slotOf[$code], $used)) {
                    continue;
                }
                $used[] = $slotOf[$code];
                Enrollment::create(['student_id' => $student['user']->id, 'section_id' => $sections[$code]->id]);
                $roster[$code][] = $student['user']->id;
            }
        }

        foreach ($sections as $code => $section) {
            $this->seedContent($section, $code, $roster[$code] ?? []);
            $this->seedMeetings($section, $code, $start, $slotOf[$code] >= 5 ? [1, 3] : [0, 2], $slots[$slotOf[$code] % 5], $roster[$code] ?? []);
            $this->seedAssessments($section, $code, $start, $roster[$code] ?? []);
        }
        $this->giveDemoStudentAWarning($sections['EN210']);
        $this->giveDemoStudentOpenWork($sections['CS201'], $sections['CS220']);

        return $sections;
    }

    /** One course with real concerns, so the attention messages have something to show. */
    private function giveDemoStudentAWarning(Section $section): void
    {
        $studentId = $this->students[0]['user']->id;
        Submission::where('student_id', $studentId)->whereIn('assessment_id', $section->assessments()->where('title', 'الكويز الأول')->pluck('id'))->delete();
        AttendanceRecord::where('student_id', $studentId)->whereHas('classSession', fn ($q) => $q->where('section_id', $section->id))->where('status', 'absent')->update(['status' => 'present']);
        AttendanceRecord::where('student_id', $studentId)->whereHas('classSession', fn ($q) => $q->where('section_id', $section->id))
            ->latest('id')->skip(2)->take(3)->get()->each->update(['status' => 'absent', 'excuse_text' => null, 'excuse_status' => null]);
    }

    /** One piece of work sent back by the instructor, and one unfinished draft. */
    private function giveDemoStudentOpenWork(Section $returned, Section $drafted): void
    {
        $studentId = $this->students[0]['user']->id;
        $work = fn (Section $section) => $section->assessments()->where('title', 'like', 'الواجب الثاني%')->first();
        Submission::create([
            'assessment_id' => $work($returned)->id, 'student_id' => $studentId, 'status' => 'returned', 'submitted_at' => now()->subDays(2),
            'body' => 'مثلت قائمة تشغيل الأغاني بقائمة مترابطة: كل أغنية عقدة تشير إلى التالية، وإضافة أغنية بين اثنتين تغير مؤشرين فقط.',
            'feedback' => 'المثال مناسب. قارن كلفة الإضافة والوصول مع المصفوفة، وأضف مصدراً واحداً على الأقل.', 'resubmit_by' => now(self::ZONE)->addDays(7)->setTime(23, 59)->utc(), 'graded_by' => $returned->instructor_id,
        ]);
        Submission::create([
            'assessment_id' => $work($drafted)->id, 'student_id' => $studentId, 'status' => 'draft',
            'body' => 'اخترت نظام حجز المواعيد في عيادة. الجداول المقترحة: المرضى، الأطباء، المواعيد.',
        ]);
    }

    protected function seedContent(Section $section, string $code, array $roster): void
    {
        $clip = __DIR__.'/media/orientation.webm';
        if (is_file($clip) && ! Storage::exists('lessons/orientation.webm')) {
            Storage::put('lessons/orientation.webm', file_get_contents($clip));
        }

        ['book' => [$book, $author], 'videos' => $videos] = $this->sources[$code];
        $opened = false;
        $position = 0;
        foreach ($this->catalogue[$code][6] as $title => $summary) {
            $position++;
            $module = $section->modules()->create(['title' => $title, 'position' => $position]);
            $lessons = [];
            if ($video = $videos[$position - 1]) {
                [$id, $original, $publisher, $seconds] = $video;
                $lessons[] = $module->lessons()->create([
                    'title' => "محاضرة: $title", 'type' => 'video', 'url' => "https://www.youtube.com/watch?v=$id",
                    'body' => "$summary\n\nالعنوان الأصلي: $original\nالناشر: {$publisher}، على يوتيوب.",
                    'duration_minutes' => max(1, (int) round($seconds / 60)), 'position' => 1,
                    // The first lecture of each course is open to visitors.
                    'is_preview' => ! $opened,
                ]);
                $opened = true;
            }
            // One uploaded file, to show resuming and automatic completion.
            if ($code === 'CS201' && $position === 1 && is_file($clip)) {
                $lessons[] = $module->lessons()->create([
                    'title' => 'كيف تستخدم صفحة المساق', 'type' => 'video', 'file_path' => 'lessons/orientation.webm', 'file_name' => 'orientation.webm',
                    'body' => 'جولة قصيرة في صفحة المساق: أين تجد المحاضرات والتسليمات والعلامات.', 'duration_minutes' => 1, 'position' => 4,
                ]);
            }
            $lessons[] = $module->lessons()->create([
                'title' => "قراءة: $title", 'type' => 'reading', 'duration_minutes' => 12, 'position' => 2,
                'body' => "$summary\n\nبعد هذه القراءة ينبغي أن تستطيع شرح الفكرة بكلماتك، وذكر مثال عليها من خارج المحاضرة، وتمييزها عن المفاهيم القريبة منها.\n\nخطوات مقترحة للدراسة:\n1. اقرأ الفقرة الأولى ثم لخصها في جملتين دون الرجوع إلى النص.\n2. اكتب مثالاً واحداً من مجال تخصصك.\n3. حل سؤال المراجعة التالي: ما أهم ما يميز «{$title}»، ومتى نحتاج إليه؟\n\nللتوسع: {$book}، {$author}.",
            ]);
            $lessons[] = $module->lessons()->create([
                'title' => "تمرين: $title", 'type' => 'reading', 'duration_minutes' => 15, 'position' => 3,
                'body' => "طبق ما تعلمته في «{$title}».\n\n1. راجع الفكرة الأساسية: $summary\n2. ابحث عن موقف حقيقي تنطبق عليه هذه الفكرة وصفه في خمسة أسطر.\n3. ناقش إجابتك مع زميل، ثم أحضرها إلى المحاضرة القادمة.",
            ]);

            $rows = [];
            foreach ($roster as $studentId) {
                foreach ($lessons as $lesson) {
                    $chance = match ($position) {
                        1 => 96, 2 => 85, 3 => 45, default => 5,
                    } - (80 - $this->ability[$studentId]) * 0.8;
                    if (mt_rand(1, 100) > $chance) {
                        continue;
                    }
                    $when = now()->subDays(max(1, 70 - $position * 18 + mt_rand(-8, 8)))->setTime(mt_rand(8, 20), mt_rand(0, 59));
                    $rows[] = [
                        'lesson_id' => $lesson->id, 'student_id' => $studentId, 'position_seconds' => 0,
                        'seconds_spent' => (int) ($lesson->duration_minutes * 60 * mt_rand(60, 130) / 100),
                        'completed_at' => $when, 'created_at' => $when, 'updated_at' => $when,
                    ];
                }
            }
            DB::table('lesson_progress')->insert($rows);
        }
    }

    protected function seedMeetings(Section $section, string $code, Carbon $start, array $days, array $time, array $roster): void
    {
        $topics = array_keys($this->catalogue[$code][6]);
        $room = 'قاعة '.(101 + $section->id % 40);
        $records = [];
        for ($week = 0; $week < 15; $week++) {
            foreach ($days as $day) {
                $begins = $start->copy()->addWeeks($week)->addDays($day)->setTime(...$time);
                $session = $section->classSessions()->create([
                    'starts_at' => $begins->copy()->utc(), 'ends_at' => $begins->copy()->addMinutes(75)->utc(), 'room' => $room,
                    'topic' => $topics[min(3, intdiv($week, 4))],
                ]);
                if ($begins->isFuture()) {
                    continue;
                }
                foreach ($roster as $studentId) {
                    $roll = mt_rand(1, 1000) / 10;
                    $absence = max(1.5, (92 - $this->ability[$studentId]) * 0.42);
                    $status = $roll < $absence ? 'absent' : ($roll < $absence + 5 ? 'late' : ($roll < $absence + 7 ? 'excused' : 'present'));
                    $records[] = [
                        'class_session_id' => $session->id, 'student_id' => $studentId, 'status' => $status,
                        'excuse_text' => $status === 'excused' ? 'مراجعة طبية' : null, 'excuse_status' => $status === 'excused' ? 'accepted' : null,
                        'created_at' => $begins->copy()->utc(), 'updated_at' => $begins->copy()->utc(),
                    ];
                }
            }
        }
        foreach (array_chunk($records, 500) as $chunk) {
            DB::table('attendance_records')->insert($chunk);
        }
    }

    protected function seedAssessments(Section $section, string $code, Carbon $start, array $roster): void
    {
        [$first, $second] = array_keys($this->catalogue[$code][6]);
        $questions = $this->catalogue[$code][7];
        $at = fn (int $days, int $hour = 23, int $minute = 59) => $start->copy()->addDays($days)->setTime($hour, $minute)->utc();
        $soon = fn (int $days) => now(self::ZONE)->addDays($days)->setTime(23, 59)->utc();
        $rubric = [['name' => 'صحة الحل', 'max' => 50], ['name' => 'وضوح الشرح', 'max' => 30], ['name' => 'التنظيم والتوثيق', 'max' => 20]];
        $make = fn (array $data) => $section->assessments()->create($data + ['status' => 'published', 'max_score' => 100]);

        $assignment = $make([
            'title' => "الواجب الأول: $first", 'type' => 'assignment', 'weight' => 10, 'opens_at' => $at(14), 'due_at' => $at(25), 'allow_late' => true,
            'late_penalty' => 10, 'rubric' => $rubric, 'file_types' => ['pdf', 'word'], 'instructions' => "اكتب حلاً من صفحة إلى صفحتين يوضح فهمك لموضوع «{$first}» مع مثال واحد على الأقل.",
        ]);
        $quiz = $make([
            'title' => 'الكويز الأول', 'type' => 'quiz', 'weight' => 5, 'max_score' => 3, 'opens_at' => $at(35, 8, 0), 'due_at' => $at(38),
            'duration_minutes' => 10, 'instructions' => 'ثلاثة أسئلة اختيار من متعدد. لديك محاولة واحدة.',
        ]);
        $midterm = $make([
            'title' => 'امتحان منتصف الفصل', 'type' => 'exam', 'weight' => 25, 'due_at' => $at(49 + $section->id % 5, 12, 0), 'duration_minutes' => 60,
            'room' => 'قاعة الامتحانات '.(1 + $section->id % 4), 'instructions' => 'امتحان ورقي يغطي الوحدتين الأولى والثانية.',
        ]);
        $open = $make([
            'title' => "الواجب الثاني: $second", 'type' => 'assignment', 'weight' => 10, 'opens_at' => now()->subDays(6), 'due_at' => $soon(2 + $section->id % 5),
            'allow_late' => true, 'late_penalty' => 10, 'max_attempts' => 2, 'rubric' => $rubric, 'file_types' => ['pdf', 'word', 'image'],
            'instructions' => "طبق مفاهيم «{$second}» على حالة من اختيارك، واذكر المصادر التي اعتمدت عليها.",
        ]);
        $openQuiz = $make([
            'title' => 'الكويز الثاني', 'type' => 'quiz', 'weight' => 5, 'max_score' => 2, 'opens_at' => now()->subDay(), 'due_at' => $soon(4 + $section->id % 4),
            'duration_minutes' => 10, 'instructions' => 'سؤالان على الوحدات الأخيرة. يبدأ الوقت عند فتح الكويز.',
        ]);
        $make([
            'title' => 'مشروع المساق', 'type' => 'project', 'weight' => 15, 'opens_at' => now()->subDays(10), 'due_at' => $soon(20 + $section->id % 6),
            'rubric' => $rubric, 'file_types' => ['pdf', 'zip'], 'instructions' => 'مشروع فردي يطبق موضوعات المساق. ارفع ملفاً واحداً بصيغة PDF أو ZIP مع وصف مختصر.',
        ]);
        $make([
            'title' => 'الامتحان النهائي', 'type' => 'exam', 'weight' => 30, 'due_at' => $at(106 + $section->id % 5, 10, 0), 'duration_minutes' => 120,
            'room' => 'قاعة الامتحانات '.(1 + $section->id % 4), 'instructions' => 'يغطي جميع وحدات المساق. أحضر بطاقتك الجامعية.',
        ]);

        foreach ([[$quiz, array_slice($questions, 0, 3)], [$openQuiz, array_slice($questions, 3)]] as [$target, $items]) {
            foreach ($items as $i => [$body, $options, $correct, $explanation]) {
                $target->questions()->create([
                    'type' => 'choice', 'body' => $body, 'options' => $options, 'correct_answer' => $options[$correct],
                    'explanation' => $explanation, 'points' => 1, 'position' => $i + 1,
                ]);
            }
        }

        $feedback = fn ($score) => $score >= 85 ? 'عمل ممتاز ومنظم. واصل بهذا المستوى.' : ($score >= 70 ? 'فهم جيد. وسع الشرح في المثال واذكر خطواتك بوضوح.' : 'راجع مفاهيم الوحدة، وزرني في الساعات المكتبية لنناقش الحل.');
        $graded = fn ($assessment, $studentId, $score, $when, $extra = []) => Submission::create($extra + [
            'assessment_id' => $assessment->id, 'student_id' => $studentId, 'status' => 'graded', 'submitted_at' => $when, 'score' => $score,
            'graded_by' => $section->instructor_id, 'graded_at' => $when->copy()->addDays(4), 'published_at' => $when->copy()->addDays(4),
        ]);

        foreach ($roster as $index => $studentId) {
            $ability = $this->ability[$studentId];
            $mark = fn ($spread = 8) => round(max(20, min(100, $this->gaussian($ability, $spread))));

            if (mt_rand(1, 100) <= min(98, $ability + 14)) {
                $late = mt_rand(1, 100) > $ability + 8;
                $raw = $mark();
                $when = $assignment->due_at->copy()->addHours($late ? mt_rand(3, 40) : -mt_rand(2, 90));
                $parts = [round($raw * 0.5), round($raw * 0.3)];
                $parts[] = $raw - array_sum($parts);
                $graded($assignment, $studentId, $late ? round($raw * 0.9) : $raw, $when, [
                    'is_late' => $late, 'body' => "أعرض في هذا الحل فكرة «{$first}» مع مثال تطبيقي وشرح للخطوات.",
                    'rubric_scores' => $parts, 'feedback' => $feedback($raw),
                ]);
            }

            if (mt_rand(1, 100) <= min(97, $ability + 12)) {
                $when = $quiz->due_at->copy()->subHours(mt_rand(2, 60));
                $submission = $graded($quiz, $studentId, 0, $when, ['started_at' => $when->copy()->subMinutes(mt_rand(3, 9))]);
                $score = 0;
                foreach ($quiz->questions as $question) {
                    $right = mt_rand(1, 100) <= $ability;
                    $wrong = array_values(array_diff($question->options, [$question->correct_answer]));
                    $submission->answers()->create([
                        'question_id' => $question->id, 'answer' => $right ? $question->correct_answer : $wrong[mt_rand(0, 2)], 'score' => $right ? 1 : 0,
                    ]);
                    $score += $right ? 1 : 0;
                }
                $submission->update(['score' => $score]);
            }

            $examMark = $mark(9);
            $graded($midterm, $studentId, $examMark, $midterm->due_at->copy(), ['feedback' => $examMark < 60 ? 'راجع أسئلة الوحدة الثانية خصوصاً.' : null]);

            // The demo student's second assignments are set up in giveDemoStudentOpenWork().
            if ($studentId !== $this->students[0]['user']->id && mt_rand(1, 100) <= 35) {
                Submission::create([
                    'assessment_id' => $open->id, 'student_id' => $studentId, 'status' => 'submitted', 'submitted_at' => now()->subHours(mt_rand(3, 90)),
                    'body' => "اخترت حالة من الحياة اليومية لتطبيق «{$second}». أبدأ بوصف المشكلة، ثم أشرح كيف يساعد المفهوم في حلها، وأختم بحدود الحل ومصادره.",
                ]);
            }
        }
    }

    private function seedCommunication(array $sections): void
    {
        $admin = User::where('role', 'admin')->first();
        $student = $this->students[0]['user'];
        $teacher = $this->instructors['CS'][0];

        foreach ([
            ['فتح باب السحب والإضافة', 'يمكنكم تعديل جداولكم من صفحة المساقات حتى نهاية الأسبوع. للاستفسار راسلوا مركز الحاسوب.', -12, null],
            ['صيانة مجدولة للنظام', 'سيتوقف النظام ساعتين فجر الجمعة لتحديث الخوادم. احفظوا أعمالكم قبل ذلك.', -3, 2],
            ['يوم التوظيف السنوي', 'تستضيف الجامعة أكثر من ثلاثين مؤسسة في القاعة الرئيسية. أحضروا سيرتكم الذاتية.', -1, 9],
            ['بداية الامتحانات النهائية', 'راجعوا مواعيد امتحاناتكم وقاعاتها من التقويم الأكاديمي.', -1, 35],
        ] as [$title, $body, $posted, $event]) {
            Announcement::create([
                'author_id' => $admin->id, 'title' => $title, 'body' => $body, 'event_at' => $event ? now()->addDays($event)->setTime(7, 0) : null,
                'created_at' => now()->addDays($posted), 'updated_at' => now()->addDays($posted),
            ]);
        }

        foreach ($sections as $section) {
            foreach ([
                ['مراجعة قبل الواجب الثاني', 'سنخصص آخر عشرين دقيقة من المحاضرة القادمة لأسئلتكم عن الواجب. اكتبوا أسئلتكم مسبقاً.', 2],
                ['نتائج منتصف الفصل', 'نُشرت العلامات. من يرغب بمراجعة ورقته فليحضر في الساعات المكتبية هذا الأسبوع.', 16],
            ] as [$title, $body, $days]) {
                Announcement::create([
                    'author_id' => $section->instructor_id, 'section_id' => $section->id, 'title' => $title, 'body' => $body,
                    'created_at' => now()->subDays($days), 'updated_at' => now()->subDays($days),
                ]);
            }
        }

        foreach ([
            [$student, $teacher, 'مرحباً دكتور، هل يجب أن نكتب كود القائمة المترابطة كاملاً في الواجب الثاني؟', 30, true],
            [$teacher, $student, 'أهلاً. يكفي كتابة دالتي الإدراج والحذف مع شرح التعقيد لكل منهما.', 26, true],
            [$student, $teacher, 'شكراً، وضحت الفكرة. سأرفع الحل قبل الموعد.', 25, false],
            [$this->students[12]['user'], $teacher, 'دكتور، لم أفهم سبب خصم علامة التوثيق في الواجب الأول. هل أستطيع مراجعتها معك؟', 73, false],
            [$this->students[27]['user'], $teacher, 'مرحباً، هل الكويز الثاني يشمل وحدة الدوال؟', 6, false],
            [$admin, $student, 'تم تحديث رقم هاتفك في السجل كما طلبت.', 50, false],
        ] as [$from, $to, $body, $hours, $read]) {
            Message::create([
                'sender_id' => $from->id, 'recipient_id' => $to->id, 'body' => $body, 'read_at' => $read ? now()->subHours($hours - 1) : null,
                'created_at' => now()->subHours($hours), 'updated_at' => now()->subHours($hours),
            ]);
        }

        $first = $sections['SE230']->assessments()->where('type', 'assignment')->latest('due_at')->first();
        $back = $sections['CS201']->assessments()->where('type', 'assignment')->latest('due_at')->first();
        $student->notify(new PortalNotice('كويز جديد متاح', 'الكويز الثاني في مساق هياكل البيانات مفتوح الآن.', '/app/tasks'));
        $student->notify(new PortalNotice('اقترب موعد التسليم', $first->title, "/app/assessments/$first->id"));
        $student->notify(new PortalNotice('أُعيد عملك للتعديل', $back->title, "/app/assessments/$back->id"));
        $teacher->notify(new PortalNotice('تسليمات جديدة بانتظار التصحيح', 'راجع قائمة التصحيح.', '/app/grading'));
        $admin->notify(new PortalNotice('طلبا انضمام من مدرّسين', 'بانتظار قرارك.', '/app/approvals'));

        $this->seedTeacherDesk($sections['CS101']);

        // Two open excuse requests so the instructor has something to decide.
        AttendanceRecord::where('status', 'absent')
            ->whereHas('classSession', fn ($q) => $q->where('section_id', $sections['CS201']->id))
            ->latest('id')->take(2)->get()
            ->each->update(['excuse_text' => 'كان لدي موعد في المستشفى وأستطيع إحضار التقرير.', 'excuse_status' => 'pending']);

        AuditLog::create(['actor_id' => $admin->id, 'action' => 'term.updated', 'subject_type' => 'AcademicTerm', 'subject_id' => 3, 'before' => ['enrollment_open' => false], 'after' => ['enrollment_open' => true], 'ip_address' => '127.0.0.1', 'created_at' => now()->subDays(12)]);
    }

    /** Work at each stage of grading: marked but unpublished, and handed in again after being sent back. */
    private function seedTeacherDesk(Section $section): void
    {
        $work = $section->assessments()->where('title', 'like', 'الواجب الثاني%')->first();
        $received = $work->submissions()->where('status', 'submitted')->latest('submitted_at')->take(4)->get();
        foreach ($received->take(3) as $i => $submission) {
            $submission->update([
                'status' => 'graded', 'score' => [86, 74, 91][$i], 'rubric_scores' => [[44, 25, 17], [37, 22, 15], [46, 27, 18]][$i],
                'feedback' => ['اختيار موفق للحالة. اذكر مصدراً ثانياً.', 'الفكرة صحيحة، ووسّع شرح الخطوات.', 'عمل متقن.'][$i], 'graded_by' => $section->instructor_id, 'graded_at' => now()->subHours(5),
            ]);
        }
        if ($again = $received->get(3)) {
            $again->update(['status' => 'returned', 'submitted_at' => now()->subDays(4), 'feedback' => 'أضف مثالاً يوضح متى تتوقف الحلقة.', 'resubmit_by' => $work->due_at, 'graded_by' => $section->instructor_id]);
            $work->submissions()->create([
                'student_id' => $again->student_id, 'attempt' => 2, 'status' => 'submitted', 'submitted_at' => now()->subHours(8),
                'body' => $again->body.' أضفت مثالاً لحلقة تقرأ الأرقام حتى يُدخل المستخدم صفراً، وهو شرط التوقف.',
            ]);
        }
    }

    private function makeSection(Course $course, AcademicTerm $term, int $capacity, string $status = 'open'): Section
    {
        $dept = substr($course->code, 0, 2);
        $pool = $this->instructors[$dept];
        // The demo instructor teaches Data Structures and Introduction to Programming.
        $pick = in_array($course->code, ['CS101', 'CS201']) ? 0 : (int) substr($course->code, 2) % count($pool);
        if (in_array($course->code, ['CS220', 'CS310'])) {
            $pick = 1;
        }

        return Section::create(['course_id' => $course->id, 'academic_term_id' => $term->id, 'instructor_id' => $pool[$pick]->id, 'number' => 1, 'capacity' => $capacity, 'status' => $status]);
    }

    /** Courses the student has not taken and whose prerequisite is passed. */
    private function eligible(int $userId, array $codes): array
    {
        $passed = $this->passed[$userId] ?? [];

        return array_values(array_filter($codes, fn ($code) => ! isset($passed[$code]) && (! $this->catalogue[$code][4] || ($passed[$this->catalogue[$code][4]] ?? false))));
    }

    /** Favours the student's own faculty, then fills from the rest. */
    private function pickCourses(array $student, array $codes, int $count): array
    {
        $weights = [];
        foreach ($codes as $code) {
            $own = $this->departments[substr($code, 0, 2)]->faculty_id === $student['faculty'];
            $weights[$code] = mt_rand(1, 100) + ($own ? 45 : 0);
        }
        arsort($weights);

        return array_slice(array_keys($weights), 0, $count);
    }

    private function gaussian(float $mean, float $deviation): float
    {
        $u = mt_rand(1, 999999) / 1000000;
        $v = mt_rand(1, 999999) / 1000000;

        return $mean + $deviation * sqrt(-2 * log($u)) * cos(2 * M_PI * $v);
    }
}
