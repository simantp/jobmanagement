<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('chat_channels', function (Blueprint $table) {
            $table->string('active_call_room', 120)->nullable()->after('is_customer_accessible');
            $table->string('active_call_type', 20)->nullable()->after('active_call_room'); // 'audio', 'video'
            $table->foreignId('active_call_user_id')->nullable()->after('active_call_type')->constrained('users')->nullOnDelete();
            $table->timestamp('active_call_started_at')->nullable()->after('active_call_user_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('chat_channels', function (Blueprint $table) {
            $table->dropForeign(['active_call_user_id']);
            $table->dropColumn([
                'active_call_room',
                'active_call_type',
                'active_call_user_id',
                'active_call_started_at',
            ]);
        });
    }
};
