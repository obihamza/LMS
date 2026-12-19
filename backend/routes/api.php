<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\AssessmentController;
use App\Http\Controllers\AssistantController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CommunicationController;
use App\Http\Controllers\CourseDecisionController;
use App\Http\Controllers\Instructor;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PhotoController;
use App\Http\Controllers\SectionController;
use App\Http\Controllers\SectionBoardController;
use App\Http\Controllers\Student;
use Illuminate\Support\Facades\Route;

// Public
Route::get('home', [CatalogController::class, 'home']);
Route::get('catalog', [CatalogController::class, 'index']);
Route::get('catalog/{course}', [CatalogController::class, 'show']);
Route::get('instructors/{user}', [CatalogController::class, 'instructor']);
Route::get('previews/{lesson}/file', [CatalogController::class, 'previewFile']);
Route::get('users/{user}/photo', [PhotoController::class, 'show']);
Route::get('departments', [CatalogController::class, 'departments']);
Route::get('session', [AuthController::class, 'session']);
Route::post('payments/webhook', [PaymentController::class, 'webhook'])->middleware('throttle:300,1');
Route::middleware('throttle:sign-in')->group(function () {
    Route::post('login', [AuthController::class, 'login']);
    Route::post('register', [AuthController::class, 'register']);
});

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('me', [AuthController::class, 'me']);
    Route::post('logout', [AuthController::class, 'logout'])->withoutMiddleware('active');
    Route::put('profile', [AuthController::class, 'updateProfile']);
    Route::post('profile/photo', [PhotoController::class, 'store'])->middleware('throttle:10,1');
    Route::delete('profile/photo', [PhotoController::class, 'destroy']);
    Route::put('password', [AuthController::class, 'updatePassword'])->middleware('throttle:10,1');

    Route::get('calendar', [CommunicationController::class, 'calendar']);
    Route::get('announcements', [CommunicationController::class, 'announcements']);
    Route::get('notifications', [CommunicationController::class, 'notifications']);
    Route::post('notifications/read', [CommunicationController::class, 'readNotifications']);
    Route::get('messages', [CommunicationController::class, 'conversations']);
    Route::get('messages/{user}', [CommunicationController::class, 'thread']);
    Route::post('messages/{user}', [CommunicationController::class, 'send'])->middleware('throttle:30,1');

    Route::get('sections', [SectionController::class, 'index']);
    Route::get('sections/{section}', [SectionController::class, 'show']);
    Route::get('sections/{section}/board', [SectionBoardController::class, 'index']);
    Route::post('sections/{section}/board', [SectionBoardController::class, 'store'])->middleware('throttle:15,1');
    Route::get('lessons/{lesson}', [SectionController::class, 'lesson']);
    Route::get('lessons/{lesson}/file', [SectionController::class, 'lessonFile']);
    Route::get('assessments/{assessment}', [AssessmentController::class, 'show']);
    Route::get('submissions/{submission}/file', [AssessmentController::class, 'file']);

    Route::middleware('role:student')->group(function () {
        Route::get('student/dashboard', [Student\RecordController::class, 'dashboard']);
        Route::get('student/course-plan', [Student\RecordController::class, 'coursePlan']);
        Route::get('student/tasks', [Student\RecordController::class, 'tasks']);
        Route::get('student/statistics', [Student\RecordController::class, 'statistics']);
        Route::get('student/attendance', [Student\RecordController::class, 'attendance']);
        Route::get('student/recommendations', [Student\RecordController::class, 'recommendations']);
        Route::post('student/recommendations', [Student\RecordController::class, 'recommendations'])->middleware('throttle:5,1');
        Route::put('student/goal', [Student\RecordController::class, 'goal']);
        Route::post('sections/{section}/enroll', [Student\EnrollmentController::class, 'store']);
        Route::delete('sections/{section}/enroll', [Student\EnrollmentController::class, 'destroy']);
        Route::post('sections/{section}/pay', [PaymentController::class, 'start'])->middleware('throttle:10,1');
        Route::get('payments', [PaymentController::class, 'index']);
        Route::get('payments/{payment}', [PaymentController::class, 'show'])->middleware('throttle:60,1');
        Route::post('payments/{payment}/demo', [PaymentController::class, 'finishDemo']);
        Route::post('sections/{section}/review', [Student\EnrollmentController::class, 'review']);
        Route::post('lessons/{lesson}/progress', [Student\WorkController::class, 'progress']);
        Route::post('assessments/{assessment}/draft', [Student\WorkController::class, 'draft'])->middleware('throttle:60,1');
        Route::post('assessments/{assessment}/submit', [Student\WorkController::class, 'submit']);
        Route::post('assessments/{assessment}/start', [Student\WorkController::class, 'start']);
        Route::post('submissions/{submission}/finish', [Student\WorkController::class, 'finish']);
        Route::post('attendance/{record}/excuse', [Student\WorkController::class, 'excuse']);
        Route::middleware('throttle:20,1')->group(function () {
            Route::get('sections/{section}/chat', [AssistantController::class, 'history']);
            Route::post('sections/{section}/chat', [AssistantController::class, 'chat']);
            Route::post('student/advice', [AssistantController::class, 'advice']);
        });
    });

    Route::middleware('role:instructor')->prefix('instructor')->group(function () {
        Route::get('department', Instructor\DepartmentController::class);
        Route::put('department/courses/{course}/decision', CourseDecisionController::class);
        Route::get('dashboard', [Instructor\OverviewController::class, 'dashboard']);
        Route::get('grading', [Instructor\OverviewController::class, 'grading']);
        Route::get('courses', [Instructor\OverviewController::class, 'courses']);
        Route::post('courses', [Instructor\OverviewController::class, 'saveCourse']);
        Route::put('courses/{course}', [Instructor\OverviewController::class, 'saveCourse']);

        Route::get('sections/{section}/students', [Instructor\SectionRecordController::class, 'students']);
        Route::get('sections/{section}/students/{user}', [Instructor\SectionRecordController::class, 'student']);
        Route::get('sections/{section}/gradebook', [Instructor\SectionRecordController::class, 'gradebook']);
        Route::get('sections/{section}/analytics', [Instructor\SectionRecordController::class, 'analytics']);
        Route::post('sections/{section}/finalize', [Instructor\SectionRecordController::class, 'finalize']);
        Route::post('sections/{section}/notify', [Instructor\SectionRecordController::class, 'notify']);
        Route::get('sections/{section}/attendance', [Instructor\AttendanceController::class, 'index']);
        Route::post('sections/{section}/sessions', [Instructor\AttendanceController::class, 'store']);
        Route::get('sessions/{classSession}', [Instructor\AttendanceController::class, 'show']);
        Route::put('sessions/{classSession}', [Instructor\AttendanceController::class, 'update']);
        Route::put('attendance/{record}/excuse', [Instructor\AttendanceController::class, 'excuse']);
        Route::get('attendance/{record}/file', [Instructor\AttendanceController::class, 'file']);

        Route::post('sections/{section}/modules', [Instructor\ContentController::class, 'storeModule']);
        Route::put('modules/{module}', [Instructor\ContentController::class, 'updateModule']);
        Route::delete('modules/{module}', [Instructor\ContentController::class, 'destroyModule']);
        Route::post('modules/{module}/lessons', [Instructor\ContentController::class, 'saveLesson']);
        Route::post('lessons/{lesson}', [Instructor\ContentController::class, 'updateLesson']);
        Route::delete('lessons/{lesson}', [Instructor\ContentController::class, 'destroyLesson']);

        Route::post('sections/{section}/assessments', [Instructor\AssessmentController::class, 'store']);
        Route::put('assessments/{assessment}', [Instructor\AssessmentController::class, 'update']);
        Route::delete('assessments/{assessment}', [Instructor\AssessmentController::class, 'destroy']);
        Route::put('assessments/{assessment}/questions', [Instructor\AssessmentController::class, 'questions']);
        Route::get('assessments/{assessment}/submissions', [Instructor\AssessmentController::class, 'submissions']);
        Route::put('assessments/{assessment}/marks', [Instructor\AssessmentController::class, 'marks']);
        Route::post('assessments/{assessment}/publish-grades', [Instructor\AssessmentController::class, 'publishGrades']);
        Route::get('submissions/{submission}', [Instructor\AssessmentController::class, 'submission']);
        Route::put('submissions/{submission}/return', [Instructor\AssessmentController::class, 'sendBack']);
        Route::put('submissions/{submission}/grade', [Instructor\AssessmentController::class, 'grade']);

        Route::middleware('throttle:20,1')->group(function () {
            Route::post('sections/{section}/draft-questions', [AssistantController::class, 'draftQuestions']);
            Route::post('submissions/{submission}/suggest-grade', [AssistantController::class, 'suggestGrade']);
        });
    });

    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('dashboard', [Admin\ReportController::class, 'dashboard']);
        Route::get('reports/{report}', [Admin\ReportController::class, 'show'])->middleware('permission:reports');
        Route::get('audit', [Admin\ReportController::class, 'audit'])->middleware('permission:audit');

        // Which accounts are visible and editable is narrowed further in the controller.
        Route::middleware('permission:accounts,admins')->group(function () {
            Route::get('users', [Admin\UserController::class, 'index']);
            Route::post('users', [Admin\UserController::class, 'store']);
            Route::put('users/{user}', [Admin\UserController::class, 'update']);
            Route::delete('users/{user}', [Admin\UserController::class, 'destroy']);
            Route::put('users/{user}/restore', [Admin\UserController::class, 'restore']);
            Route::put('users/{user}/status', [Admin\UserController::class, 'status']);
        });
        Route::post('users/import', [Admin\UserController::class, 'import'])->middleware('permission:accounts');

        Route::get('structure', [Admin\AcademicController::class, 'structure'])->middleware('permission:courses,enrollment,reports');
        Route::middleware('permission:courses')->group(function () {
            Route::post('faculties', [Admin\AcademicController::class, 'saveFaculty']);
            Route::put('faculties/{faculty}', [Admin\AcademicController::class, 'saveFaculty']);
            Route::delete('faculties/{faculty}', [Admin\AcademicController::class, 'destroyFaculty']);
            Route::post('departments', [Admin\AcademicController::class, 'saveDepartment']);
            Route::put('departments/{department}', [Admin\AcademicController::class, 'saveDepartment']);
            Route::delete('departments/{department}', [Admin\AcademicController::class, 'destroyDepartment']);
            Route::post('terms', [Admin\AcademicController::class, 'saveTerm']);
            Route::put('terms/{term}', [Admin\AcademicController::class, 'saveTerm']);
            Route::get('courses', [Admin\AcademicController::class, 'courses']);
            Route::post('courses', [Admin\AcademicController::class, 'saveCourse']);
            Route::put('courses/{course}', [Admin\AcademicController::class, 'saveCourse']);
            Route::put('courses/{course}/decision', CourseDecisionController::class);
        });
        Route::middleware('permission:enrollment')->group(function () {
            Route::get('sections', [Admin\AcademicController::class, 'sections']);
            Route::post('sections', [Admin\AcademicController::class, 'saveSection']);
            Route::put('sections/{section}', [Admin\AcademicController::class, 'saveSection']);
            Route::get('sections/{section}/enrollments', [Admin\AcademicController::class, 'enrollments']);
            Route::post('sections/{section}/enrollments', [Admin\AcademicController::class, 'enroll']);
            Route::get('students/{user}', [Admin\StudentFileController::class, 'show']);
            Route::put('enrollments/{enrollment}/withdraw', [Admin\AcademicController::class, 'withdraw']);
        });

        Route::middleware('permission:reviews')->group(function () {
            Route::get('reviews', [Admin\ModerationController::class, 'reviews']);
        });
        Route::middleware('permission:payments')->group(function () {
            Route::get('payments', [Admin\PaymentController::class, 'index']);
            Route::post('payments/{payment}/refund', [Admin\PaymentController::class, 'refund']);
        });
        Route::middleware('permission:announcements')->group(function () {
            Route::post('announcements', [Admin\ModerationController::class, 'announce']);
            Route::delete('announcements/{announcement}', [Admin\ModerationController::class, 'destroyAnnouncement']);
        });
    });
});
