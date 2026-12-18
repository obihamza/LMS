<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PermissionTest extends TestCase
{
    use RefreshDatabase;

    private const PAGES = [
        'users' => ['accounts', 'admins'], 'structure' => ['courses', 'enrollment', 'reports'], 'courses' => ['courses'], 'sections' => ['enrollment'],
        'reports/courses' => ['reports'], 'reviews' => ['reviews'], 'audit' => ['audit'],
    ];

    public function test_each_permission_opens_only_its_own_pages(): void
    {
        foreach ([...array_map(fn ($p) => [$p], User::PERMISSIONS), []] as $held) {
            $this->actingAs($this->person('admin', 'active', $held))->getJson('/api/admin/dashboard')->assertOk();
            foreach (self::PAGES as $page => $needs) {
                $this->getJson("/api/admin/$page")->assertStatus(array_intersect($held, $needs) ? 200 : 403);
            }
        }
    }

    public function test_writing_needs_the_permission_too(): void
    {
        $section = $this->section();
        $this->actingAs($this->person('admin', 'active', ['reports']));
        $this->postJson('/api/admin/announcements', ['title' => 'x', 'body' => 'x'])->assertForbidden();
        $this->postJson('/api/admin/departments', [])->assertForbidden();
        $this->postJson('/api/admin/users', [])->assertForbidden();
        $this->postJson('/api/admin/users/import', [])->assertForbidden();
        $this->putJson("/api/admin/sections/$section->id", [])->assertForbidden();
        $this->getJson("/api/sections/$section->id")->assertForbidden();
        $this->getJson('/api/admin/reports/users')->assertForbidden();
    }

    public function test_account_staff_cannot_reach_or_create_administrators(): void
    {
        $boss = $this->person('admin');
        $clerk = $this->person('admin', 'active', ['accounts']);
        $form = ['name' => 'New', 'email' => 'new@example.test', 'password' => 'secret-pass-1', 'role' => 'admin', 'permissions' => User::PERMISSIONS];
        $this->actingAs($clerk)->postJson('/api/admin/users', $form)->assertForbidden();
        $this->putJson("/api/admin/users/$boss->id", ['name' => 'x', 'email' => $boss->email, 'password' => 'stolen-pass-1'])->assertForbidden();
        $this->putJson("/api/admin/users/$boss->id/status", ['status' => 'suspended'])->assertForbidden();
        $this->putJson("/api/admin/users/$clerk->id", ['name' => 'x', 'email' => $clerk->email, 'permissions' => User::PERMISSIONS])->assertForbidden();
        $this->getJson('/api/admin/users?role=admin')->assertOk()->assertJsonCount(0, 'data');
        $this->assertSame(['accounts'], $clerk->fresh()->permissions);
        $this->assertFalse(User::where('email', 'new@example.test')->exists());
    }

    public function test_staff_manager_grants_permissions_but_never_changes_their_own(): void
    {
        $boss = $this->person('admin', 'active', ['admins']);
        $form = ['name' => 'New', 'email' => 'new@example.test', 'password' => 'secret-pass-1', 'role' => 'admin'];
        $this->actingAs($boss)->postJson('/api/admin/users', $form)->assertUnprocessable()->assertJsonValidationErrors('permissions');
        $this->postJson('/api/admin/users', $form + ['permissions' => ['everything']])->assertUnprocessable();
        $id = $this->postJson('/api/admin/users', $form + ['permissions' => ['reviews']])->assertCreated()->json('user.id');
        $this->putJson("/api/admin/users/$id", ['name' => 'New', 'email' => 'new@example.test', 'permissions' => ['reports']])->assertOk();
        $this->assertSame(['reports'], User::find($id)->permissions);
        $this->assertDatabaseHas('audit_logs', ['action' => 'user.updated', 'subject_id' => $id]);
        $this->putJson("/api/admin/users/$boss->id", ['name' => 'Boss', 'email' => $boss->email, 'permissions' => User::PERMISSIONS])->assertOk();
        $this->assertSame(['admins'], $boss->fresh()->permissions);

        // Managing staff does not include student accounts.
        $student = $this->person('student');
        $this->putJson("/api/admin/users/$student->id/status", ['status' => 'suspended'])->assertForbidden();
    }

    public function test_permissions_sent_for_other_roles_are_ignored(): void
    {
        $student = $this->person('student');
        $form = ['name' => 'S', 'email' => $student->email, 'department_id' => $this->department()->id, 'permissions' => ['accounts']];
        $this->actingAs($this->person('admin'))->putJson("/api/admin/users/$student->id", $form)->assertOk();
        $this->assertNull($student->fresh()->permissions);
        $this->actingAs($student->fresh())->putJson('/api/profile', ['phone' => '1', 'permissions' => ['accounts'], 'role' => 'admin'])
            ->assertOk()->assertJsonPath('user.role', 'student')->assertJsonPath('user.permissions', []);
    }

    public function test_a_student_photo_is_private_to_the_people_who_teach_them(): void
    {
        Storage::fake('local');
        $student = $this->person('student');
        $teacher = $this->person('instructor');
        $this->enroll($student, $this->section($teacher));
        $url = "/api/users/$student->id/photo";
        $first = $this->actingAs($student)->postJson('/api/profile/photo', ['photo' => $this->image(200, 200)])->assertOk()->json('user.photo');
        $this->assertStringStartsWith($url, $first);
        $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->actingAs($teacher)->get($url)->assertOk();
        $this->actingAs($this->person('student'))->get($url)->assertNotFound();
        $this->actingAs($this->person('instructor'))->get($url)->assertNotFound();

        $old = $student->fresh()->photo_path;
        $second = $this->actingAs($student->fresh())->postJson('/api/profile/photo', ['photo' => $this->image(200, 200)])->assertOk()->json('user.photo');
        $this->assertNotSame($first, $second);
        Storage::assertMissing($old);
        $this->deleteJson('/api/profile/photo')->assertOk()->assertJsonPath('user.photo', null);
        $this->assertSame([], Storage::allFiles('photos'));
    }

    public function test_guests_see_instructor_photos_only(): void
    {
        Storage::fake('local');
        Storage::put('photos/a.png', 'x');
        foreach (['instructor' => 200, 'student' => 404, 'admin' => 404] as $role => $status) {
            $user = $this->person($role);
            $user->update(['photo_path' => 'photos/a.png']);
            $this->get("/api/users/$user->id/photo")->assertStatus($status);
        }
    }

    public function test_photo_upload_rejects_other_files(): void
    {
        Storage::fake('local');
        $this->actingAs($this->person('student'));
        $script = UploadedFile::fake()->createWithContent('me.png', '<?php echo 1;');
        $drawing = UploadedFile::fake()->createWithContent('me.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"/>');
        foreach ([$script, $drawing, $this->image(300, 200), $this->image(1500, 1500)] as $file) {
            $this->postJson('/api/profile/photo', ['photo' => $file])->assertUnprocessable();
        }
    }

    /** A real one-colour PNG, built by hand because the GD extension may be missing. */
    private function image(int $width, int $height): UploadedFile
    {
        $chunk = fn (string $type, string $data) => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
        $rows = gzcompress(str_repeat("\0".str_repeat("\x80", $width), $height));

        return UploadedFile::fake()->createWithContent('me.png', "\x89PNG\r\n\x1a\n".$chunk('IHDR', pack('NNCCCCC', $width, $height, 8, 0, 0, 0, 0)).$chunk('IDAT', $rows).$chunk('IEND', ''));
    }
}
