<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const EARLIER = ['accounts', 'admins', 'courses', 'enrollment', 'reports', 'reviews', 'announcements', 'audit'];

    public function up(): void
    {
        // Null means free. The price has no effect while payments are off.
        Schema::table('courses', fn (Blueprint $table) => $table->decimal('price', 8, 2)->nullable()->after('credit_hours'));

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('section_id')->constrained()->restrictOnDelete();
            $table->decimal('amount', 8, 2);
            $table->char('currency', 3);
            $table->enum('provider', ['stripe', 'demo']);
            $table->enum('status', ['pending', 'paid', 'failed', 'expired', 'refunded'])->default('pending')->index();
            $table->string('reference')->nullable()->unique();
            $table->text('checkout_url')->nullable();
            $table->dateTime('expires_at');
            $table->dateTime('paid_at')->nullable();
            $table->dateTime('refunded_at')->nullable();
            $table->timestamps();
            $table->index(['section_id', 'student_id', 'status']);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->dateTime('reported_at')->nullable()->index()->after('moderation_note');
            $table->string('report_reason')->nullable()->after('reported_at');
        });

        // Staff who could do everything still can.
        foreach (DB::table('users')->where('role', 'admin')->get(['id', 'permissions']) as $member) {
            $held = json_decode($member->permissions ?? '[]', true);
            if (array_diff(self::EARLIER, $held) === []) {
                DB::table('users')->where('id', $member->id)->update(['permissions' => json_encode(array_values(array_unique([...$held, 'payments'])))]);
            }
        }
    }

    public function down(): void
    {
        foreach (DB::table('users')->where('role', 'admin')->get(['id', 'permissions']) as $member) {
            DB::table('users')->where('id', $member->id)->update(['permissions' => json_encode(array_values(array_diff(json_decode($member->permissions ?? '[]', true), ['payments'])))]);
        }
        Schema::table('reviews', fn (Blueprint $table) => $table->dropColumn(['reported_at', 'report_reason']));
        Schema::dropIfExists('payments');
        Schema::table('courses', fn (Blueprint $table) => $table->dropColumn('price'));
    }
};
