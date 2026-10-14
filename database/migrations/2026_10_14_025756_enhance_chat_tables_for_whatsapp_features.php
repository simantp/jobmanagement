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
        Schema::table('chat_channels', function (Blueprint $table): void {
            if (! Schema::hasColumn('chat_channels', 'is_customer_accessible')) {
                $table->boolean('is_customer_accessible')->default(false)->after('description');
            }
        });

        Schema::table('chat_messages', function (Blueprint $table): void {
            if (! Schema::hasColumn('chat_messages', 'voice_duration')) {
                $table->unsignedSmallInteger('voice_duration')->nullable()->after('attachment_type');
            }
            if (! Schema::hasColumn('chat_messages', 'location_data')) {
                $table->json('location_data')->nullable()->after('voice_duration');
            }
            if (! Schema::hasColumn('chat_messages', 'delivered_at')) {
                $table->timestamp('delivered_at')->nullable()->after('location_data');
            }
        });

        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'last_active_at')) {
                $table->timestamp('last_active_at')->nullable()->after('is_active');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('chat_channels', function (Blueprint $table): void {
            if (Schema::hasColumn('chat_channels', 'is_customer_accessible')) {
                $table->dropColumn('is_customer_accessible');
            }
        });

        Schema::table('chat_messages', function (Blueprint $table): void {
            $drop = [];
            if (Schema::hasColumn('chat_messages', 'voice_duration')) {
                $drop[] = 'voice_duration';
            }
            if (Schema::hasColumn('chat_messages', 'location_data')) {
                $drop[] = 'location_data';
            }
            if (Schema::hasColumn('chat_messages', 'delivered_at')) {
                $drop[] = 'delivered_at';
            }
            if (! empty($drop)) {
                $table->dropColumn($drop);
            }
        });

        Schema::table('users', function (Blueprint $table): void {
            if (Schema::hasColumn('users', 'last_active_at')) {
                $table->dropColumn('last_active_at');
            }
        });
    }
};
