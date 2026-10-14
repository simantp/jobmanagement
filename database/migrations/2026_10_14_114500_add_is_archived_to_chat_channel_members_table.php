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
        Schema::table('chat_channel_members', function (Blueprint $table): void {
            if (! Schema::hasColumn('chat_channel_members', 'is_archived')) {
                $table->boolean('is_archived')->default(false)->after('is_muted');
            }
            if (! Schema::hasColumn('chat_channel_members', 'archived_at')) {
                $table->timestamp('archived_at')->nullable()->after('is_archived');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('chat_channel_members', function (Blueprint $table): void {
            $drop = [];
            if (Schema::hasColumn('chat_channel_members', 'is_archived')) {
                $drop[] = 'is_archived';
            }
            if (Schema::hasColumn('chat_channel_members', 'archived_at')) {
                $drop[] = 'archived_at';
            }
            if (! empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
