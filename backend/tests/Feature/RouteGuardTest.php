<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route;
use Illuminate\Support\Collection;
use Tests\TestCase;

/** Walks every route, so one added later without a guard fails here. */
class RouteGuardTest extends TestCase
{
    use RefreshDatabase;

    private const PUBLIC = ['home', 'catalog', 'catalog/{course}', 'instructors/{user}', 'previews/{lesson}/file', 'users/{user}/photo', 'departments', 'session', 'payments/webhook', 'login', 'register'];

    private function routes(): Collection
    {
        return collect(app('router')->getRoutes()->getRoutes())->filter(fn (Route $r) => str_starts_with($r->uri(), 'api/'));
    }

    private function hit(Route $route)
    {
        return $this->json(collect($route->methods())->reject('HEAD')->first(), '/'.preg_replace('/\{\w+\}/', '1', $route->uri()));
    }

    public function test_only_the_listed_routes_are_public(): void
    {
        $open = $this->routes()->reject(fn ($r) => in_array('auth:sanctum', $r->gatherMiddleware()))->map(fn ($r) => substr($r->uri(), 4))->unique()->values()->all();
        $this->assertEqualsCanonicalizing(self::PUBLIC, $open);
    }

    public function test_guests_are_refused_everywhere_else(): void
    {
        foreach ($this->routes()->filter(fn ($r) => in_array('auth:sanctum', $r->gatherMiddleware())) as $route) {
            $this->assertSame(401, $this->hit($route)->status(), $route->uri());
        }
    }

    public function test_every_area_refuses_the_other_roles(): void
    {
        $this->withoutMiddleware('Illuminate\Routing\Middleware\ThrottleRequests');
        $people = ['student' => $this->person('student'), 'instructor' => $this->person('instructor'), 'admin' => $this->person('admin')];
        $checked = 0;
        foreach ($this->routes() as $route) {
            $owner = collect($route->gatherMiddleware())->first(fn ($m) => is_string($m) && str_starts_with($m, 'role:'));
            foreach ($owner ? collect($people)->except(substr($owner, 5)) : [] as $role => $person) {
                // A missing record may answer 404 first, which also gives nothing away.
                $this->assertContains($this->actingAs($person)->hit($route)->status(), [403, 404], "$role → {$route->uri()}");
                $checked++;
            }
        }
        $this->assertGreaterThan(150, $checked);
    }

    public function test_a_computer_center_member_without_permissions_reaches_only_the_dashboard(): void
    {
        $member = $this->person('admin', 'active', []);
        foreach ($this->routes()->filter(fn ($r) => in_array('role:admin', $r->gatherMiddleware())) as $route) {
            if ($route->uri() !== 'api/admin/dashboard') {
                $this->assertContains($this->actingAs($member)->hit($route)->status(), [403, 404], $route->uri());
            }
        }
        foreach (User::PERMISSIONS as $permission) {
            $this->assertFalse($member->permitted($permission));
        }
    }

    public function test_answers_carry_protective_headers(): void
    {
        $this->getJson('/api/home')->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('X-Frame-Options', 'DENY')->assertHeader('Referrer-Policy', 'same-origin');
    }
}
