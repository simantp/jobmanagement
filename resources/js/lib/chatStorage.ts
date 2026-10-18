import { ChatMessage } from '@/types';

export interface QueuedOfflineMessage {
    client_temp_id: string;
    channel_id: number;
    message: string;
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_type?: 'image' | 'document' | 'audio' | 'location' | null;
    voice_duration?: number | null;
    location_data?: { lat: number; lng: number; address?: string; label?: string } | null;
    created_at: string;
}

const STORAGE_PREFIX = 'hs_chat_';
const QUEUE_KEY = `${STORAGE_PREFIX}offline_queue`;

export const chatStorage = {
    /**
     * Get cached messages for a channel so technicians can view history offline.
     */
    getCachedMessages(channelId: number, userId?: number | null): ChatMessage[] {
        if (typeof window === 'undefined') return [];
        try {
            const userKey = userId ? `${STORAGE_PREFIX}u${userId}_messages_${channelId}` : null;
            const legacyKey = `${STORAGE_PREFIX}messages_${channelId}`;
            const raw = (userKey ? localStorage.getItem(userKey) : null) || localStorage.getItem(legacyKey);
            if (!raw) return [];
            return JSON.parse(raw);
        } catch (e) {
            console.warn('Failed to load cached chat messages:', e);
            return [];
        }
    },

    /**
     * Persist messages locally for instant offline availability.
     */
    setCachedMessages(channelId: number, messages: ChatMessage[], userId?: number | null): void {
        if (typeof window === 'undefined') return;
        try {
            // Keep recent 120 messages per channel to conserve localStorage
            const toStore = messages.slice(-120);
            const userKey = userId ? `${STORAGE_PREFIX}u${userId}_messages_${channelId}` : `${STORAGE_PREFIX}messages_${channelId}`;
            localStorage.setItem(userKey, JSON.stringify(toStore));
        } catch (e) {
            console.warn('Failed to cache chat messages:', e);
        }
    },

    /**
     * Get all outgoing messages queued while offline.
     */
    getOfflineQueue(): QueuedOfflineMessage[] {
        if (typeof window === 'undefined') return [];
        try {
            const raw = localStorage.getItem(QUEUE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    },

    /**
     * Queue a message to send when connectivity returns.
     */
    enqueueOfflineMessage(item: QueuedOfflineMessage): void {
        if (typeof window === 'undefined') return;
        try {
            const queue = this.getOfflineQueue();
            queue.push(item);
            localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        } catch (e) {
            console.warn('Failed to enqueue offline chat message:', e);
        }
    },

    /**
     * Remove a successfully synced message from queue.
     */
    dequeueOfflineMessage(clientTempId: string): void {
        if (typeof window === 'undefined') return;
        try {
            const queue = this.getOfflineQueue().filter((q) => q.client_temp_id !== clientTempId);
            localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        } catch (e) {
            console.warn('Failed to dequeue offline message:', e);
        }
    },

    /**
     * Check if currently online.
     */
    isOnline(): boolean {
        return typeof navigator !== 'undefined' ? navigator.onLine : true;
    },
};
