import React, { useEffect, useRef, useState, useCallback } from 'react';
import { usePage } from '@inertiajs/react';
import { PageProps, ChatChannel, ChatMessage, User } from '@/types';
import {
    MessageSquare,
    Send,
    Image as ImageIcon,
    X,
    Users,
    Briefcase,
    Sparkles,
    Volume2,
    VolumeX,
    Check,
    CheckCheck,
    Clock,
    Paperclip,
    Search,
    UserPlus,
    UserMinus,
    Pencil,
    FileText,
    Download,
    Loader2,
    Menu,
    Plus,
    ExternalLink,
    WifiOff,
    UserCheck,
    MessageCircle,
    Archive,
    ArchiveRestore,
    AtSign,
    Building2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { formatTimeAgo } from '@/lib/utils';
import { chatStorage, QueuedOfflineMessage } from '@/lib/chatStorage';

interface ChatDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    initialChannelId?: number | null;
}

export function ChatDrawer({ isOpen, onClose, initialChannelId }: ChatDrawerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [channels, setChannels] = useState<ChatChannel[]>([]);
    const [availableUsers, setAvailableUsers] = useState<User[]>([]);
    const [selectedChannel, setSelectedChannel] = useState<ChatChannel | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loadingChannels, setLoadingChannels] = useState(false);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [inputText, setInputText] = useState('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [totalUnread, setTotalUnread] = useState(0);

    // Sidebar states
    const [sidebarSearch, setSidebarSearch] = useState('');
    const [filterTab, setFilterTab] = useState<'all' | 'direct' | 'general' | 'team' | 'job' | 'archived'>('all');
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [archivingChannelId, setArchivingChannelId] = useState<number | null>(null);

    // New Direct Chat Modal
    const [directModalOpen, setDirectModalOpen] = useState(false);
    const [directSearch, setDirectSearch] = useState('');
    const [directStarting, setDirectStarting] = useState(false);

    // Real-time WhatsApp sync states
    const [typingUsers, setTypingUsers] = useState<Array<{ id: number; name: string }>>([]);
    const [onlineMembers, setOnlineMembers] = useState<Record<number, { id: number; name: string; is_online: boolean }>>({});
    const [isOnlineState, setIsOnlineState] = useState<boolean>(() => chatStorage.isOnline());

    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
        if (typeof window === 'undefined') return true;
        return localStorage.getItem('hs_chat_sound') !== 'false';
    });

    // Members Modal State
    const [membersModalOpen, setMembersModalOpen] = useState(false);
    const [channelMembers, setChannelMembers] = useState<User[]>([]);
    const [canManageMembers, setCanManageMembers] = useState(false);
    const [loadingMembers, setLoadingMembers] = useState(false);
    const [selectedUserToAdd, setSelectedUserToAdd] = useState<string>('');
    const [memberActionLoading, setMemberActionLoading] = useState(false);

    // Channel Rename Modal State
    const [renameModalOpen, setRenameModalOpen] = useState(false);
    const [renameChannelInput, setRenameChannelInput] = useState('');
    const [renamingLoading, setRenamingLoading] = useState(false);

    // Message Inline Editing State
    const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
    const [editMessageInput, setEditMessageInput] = useState('');
    const [savingEditLoading, setSavingEditLoading] = useState(false);

    // Seen By Modal State
    const [seenByModalMessage, setSeenByModalMessage] = useState<ChatMessage | null>(null);

    // @ Mention Autocomplete States
    const [mentionMenuOpen, setMentionMenuOpen] = useState(false);
    const [mentionQuery, setMentionQuery] = useState('');
    const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
    const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);
    const [pendingMentions, setPendingMentions] = useState<number[]>([]);
    const chatInputRef = useRef<HTMLInputElement>(null);

    const mentionCandidates = React.useMemo(() => {
        const list: Array<{ id: number; name: string; avatar?: string | null; role: string; department?: string | null }> = [];
        const seen = new Set<number>();

        if (selectedChannel?.members) {
            selectedChannel.members.forEach((m) => {
                if (m.id !== currentUser.id && !seen.has(m.id)) {
                    seen.add(m.id);
                    list.push({ id: m.id, name: m.name, avatar: m.avatar, role: m.role, department: m.department });
                }
            });
        }

        if (channelMembers) {
            channelMembers.forEach((m) => {
                if (m.id !== currentUser.id && !seen.has(m.id)) {
                    seen.add(m.id);
                    list.push({ id: m.id, name: m.name, avatar: m.avatar, role: m.role, department: m.department });
                }
            });
        }

        availableUsers.forEach((u) => {
            if (u.id !== currentUser.id && !seen.has(u.id)) {
                seen.add(u.id);
                list.push({ id: u.id, name: u.name, avatar: u.avatar, role: u.role, department: u.department });
            }
        });

        return list;
    }, [selectedChannel, channelMembers, availableUsers, currentUser.id]);

    const filteredMentionCandidates = React.useMemo(() => {
        if (!mentionQuery) return mentionCandidates.slice(0, 8);
        const q = mentionQuery.toLowerCase();
        return mentionCandidates.filter((c) =>
            c.name.toLowerCase().includes(q) ||
            (c.department && c.department.toLowerCase().includes(q)) ||
            (c.role && c.role.toLowerCase().includes(q))
        ).slice(0, 8);
    }, [mentionCandidates, mentionQuery]);

    const renderMessageText = (text: string) => {
        if (!text) return null;
        const mentionRegex = /(@[A-Za-z0-9_\-]+(?:\s+[A-Za-z0-9_\-]+)?)/g;
        const parts = text.split(mentionRegex);

        return parts.map((part, i) => {
            if (part.startsWith('@')) {
                return (
                    <span
                        key={i}
                        className="inline-flex items-center gap-0.5 font-bold px-1.5 py-0.2 mx-0.5 rounded-md bg-[#010736]/30 dark:bg-[#FCF1D0]/20 text-[#FCF1D0] border border-[#FCF1D0]/30 shadow-2xs"
                    >
                        <AtSign className="h-2.5 w-2.5 inline shrink-0" />
                        <span>{part.substring(1)}</span>
                    </span>
                );
            }
            return part;
        });
    };

    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesRef = useRef<ChatMessage[]>([]);
    messagesRef.current = messages;

    const fileInputRef = useRef<HTMLInputElement>(null);
    const docInputRef = useRef<HTMLInputElement>(null);
    const prevLatestMsgIdRef = useRef<number | null>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    // Audio chime & mobile vibration feedback
    const notifyNewMessage = useCallback(() => {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
                navigator.vibrate([100, 50, 100]);
            } catch {
                // Ignore
            }
        }

        if (!soundEnabled) return;
        try {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(659.25, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.28);
        } catch {
            // Audio policy
        }
    }, [soundEnabled]);

    const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
        if (messagesContainerRef.current) {
            const container = messagesContainerRef.current;
            container.scrollTo({
                top: container.scrollHeight + 1000,
                behavior,
            });
        }
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({
                behavior,
                block: 'end',
            });
        }
    }, []);

    // Fetch channels & active jobs
    const fetchChannels = useCallback(async () => {
        setLoadingChannels(true);
        try {
            const res = await fetch(route('chat.channels'), {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                setChannels(data.channels || []);
                setAvailableUsers(data.available_users || []);
                setTotalUnread(data.total_unread || 0);

                setSelectedChannel((current) => {
                    if (initialChannelId) {
                        const target = data.channels?.find((c: ChatChannel) => c.id === initialChannelId);
                        if (target) return target;
                    }
                    if (current) {
                        const updated = data.channels?.find((c: ChatChannel) => c.id === current.id);
                        return updated || current;
                    }
                    if (data.channels?.length > 0) {
                        const unreadChannel = data.channels.find((c: ChatChannel) => (c.unread_count || 0) > 0);
                        return unreadChannel || data.channels[0];
                    }
                    return null;
                });
            }
        } catch {
            // Ignore
        } finally {
            setLoadingChannels(false);
        }
    }, [initialChannelId]);

    // Fetch Messages for Selected Channel
    const fetchMessages = useCallback(async (channelId: number, silent = false) => {
        // Instant render from offline cache first (scoped by user ID)
        const cached = chatStorage.getCachedMessages(channelId, currentUser.id);
        if (cached && cached.length > 0) {
            setMessages(cached);
        } else if (!silent) {
            setMessages([]);
        }

        // Only show spinner when loading uncached messages
        if (!silent && (!cached || cached.length === 0)) {
            setLoadingMessages(true);
        }

        try {
            const res = await fetch(route('chat.messages', channelId), {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                const newMessages: ChatMessage[] = data.messages || [];

                setMessages((prev) => {
                    const latest = newMessages[newMessages.length - 1];
                    if (
                        latest &&
                        prevLatestMsgIdRef.current &&
                        latest.id > prevLatestMsgIdRef.current &&
                        latest.user.id !== currentUser.id
                    ) {
                        notifyNewMessage();
                    }
                    if (latest) {
                        prevLatestMsgIdRef.current = latest.id;
                    }
                    chatStorage.setCachedMessages(channelId, newMessages, currentUser.id);
                    return newMessages;
                });
            }
        } catch {
            // Keep cached if network fails
        } finally {
            if (!silent) setLoadingMessages(false);
        }
    }, [currentUser.id, notifyNewMessage]);

    // Low-latency sync heartbeat for WhatsApp delivery, read statuses, and typing
    const syncActiveChannel = useCallback(async (channelId: number) => {
        if (!channelId) return;

        try {
            const lastMsg = messagesRef.current[messagesRef.current.length - 1];
            const afterId = lastMsg && typeof lastMsg.id === 'number' ? lastMsg.id : 0;

            const res = await fetch(`${route('chat.sync', channelId)}?after_id=${afterId}&is_active_view=1`, {
                headers: { Accept: 'application/json' },
            });

            if (res.ok) {
                const data = await res.json();

                // Typing users
                setTypingUsers(data.typing || []);

                // Online members
                if (data.online_members) {
                    setOnlineMembers(data.online_members);
                }

                // Status updates (sent -> delivered -> read)
                if (data.message_statuses && Object.keys(data.message_statuses).length > 0) {
                    setMessages((prev) => {
                        let changed = false;
                        const next = prev.map((msg) => {
                            const newStatus = data.message_statuses[msg.id];
                            if (newStatus && newStatus !== msg.status) {
                                changed = true;
                                return { ...msg, status: newStatus };
                            }
                            return msg;
                        });
                        if (changed) {
                            chatStorage.setCachedMessages(channelId, next, currentUser.id);
                        }
                        return changed ? next : prev;
                    });
                }

                // Seen by readers real-time update
                if (data.updated_seen_by && Object.keys(data.updated_seen_by).length > 0) {
                    setMessages((prev) => {
                        let changed = false;
                        const next = prev.map((msg) => {
                            const newSeenBy = data.updated_seen_by[msg.id];
                            if (newSeenBy && JSON.stringify(newSeenBy) !== JSON.stringify(msg.seen_by)) {
                                changed = true;
                                return { ...msg, seen_by: newSeenBy };
                            }
                            return msg;
                        });
                        if (changed) {
                            chatStorage.setCachedMessages(channelId, next, currentUser.id);
                        }
                        return changed ? next : prev;
                    });
                }

                // New incoming messages
                if (data.messages && data.messages.length > 0) {
                    setMessages((prev) => {
                        const existingIds = new Set(prev.map((m) => m.id));
                        const fresh = data.messages.filter((m: ChatMessage) => !existingIds.has(m.id));
                        if (fresh.length === 0) return prev;

                        const latest = fresh[fresh.length - 1];
                        if (latest && latest.user.id !== currentUser.id) {
                            notifyNewMessage();
                            setSelectedChannel((prev) => (prev ? { ...prev, is_archived: false } : null));
                            setChannels((prevList) =>
                                prevList.map((c) => (c.id === channelId ? { ...c, is_archived: false } : c))
                            );
                        }
                        const merged = [...prev, ...fresh].sort((a, b) => (Number(a.id) > Number(b.id) ? 1 : -1));
                        chatStorage.setCachedMessages(channelId, merged, currentUser.id);
                        return merged;
                    });
                    setTimeout(() => scrollToBottom('smooth'), 50);
                }
            }
        } catch {
            // Pause on offline
        }
    }, [currentUser.id, notifyNewMessage, scrollToBottom]);

    // Flush offline queue when reconnected
    const flushOfflineQueue = useCallback(async () => {
        const queue = chatStorage.getOfflineQueue();
        if (queue.length === 0) return;

        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        for (const item of queue) {
            try {
                const res = await fetch(route('chat.send-message', item.channel_id), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken || '',
                        Accept: 'application/json',
                    },
                    body: JSON.stringify({
                        message: item.message,
                        location_data: item.location_data,
                        voice_duration: item.voice_duration,
                    }),
                });
                if (res.ok) {
                    const data = await res.json();
                    chatStorage.dequeueOfflineMessage(item.client_temp_id);
                    if (data.message && selectedChannel?.id === item.channel_id) {
                        setMessages((prev) =>
                            prev.map((m) =>
                                String(m.id) === item.client_temp_id ? data.message : m
                            )
                        );
                    }
                }
            } catch {
                break;
            }
        }
    }, [selectedChannel?.id]);

    useEffect(() => {
        const handleOnline = () => {
            setIsOnlineState(true);
            flushOfflineQueue();
        };
        const handleOffline = () => {
            setIsOnlineState(false);
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [flushOfflineQueue]);

    // Direct 1-to-1 Chat Starter
    const handleStartDirectChat = async (targetUser: User) => {
        setDirectStarting(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('chat.direct', targetUser.id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.channel) {
                    await fetchChannels();
                    setSelectedChannel(data.channel);
                    setDirectModalOpen(false);
                    setMobileSidebarOpen(false);
                }
            }
        } catch {
            // Error
        } finally {
            setDirectStarting(false);
        }
    };

    // Typing heartbeat emitter & @ mention detection
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const nextVal = e.target.value;
        setInputText(nextVal);

        const cursorPos = e.target.selectionStart ?? nextVal.length;
        const textBeforeCursor = nextVal.substring(0, cursorPos);
        const lastAtPos = textBeforeCursor.lastIndexOf('@');

        if (lastAtPos !== -1) {
            const queryText = textBeforeCursor.substring(lastAtPos + 1);
            if (!queryText.includes('\n') && queryText.length <= 25) {
                const charBeforeAt = lastAtPos === 0 ? ' ' : textBeforeCursor[lastAtPos - 1];
                if (/[\s\(\[\{]/.test(charBeforeAt) || lastAtPos === 0) {
                    setMentionStartIndex(lastAtPos);
                    setMentionQuery(queryText);
                    setMentionMenuOpen(true);
                    setMentionSelectedIndex(0);
                } else {
                    setMentionMenuOpen(false);
                }
            } else {
                setMentionMenuOpen(false);
            }
        } else {
            setMentionMenuOpen(false);
            setMentionStartIndex(null);
            setMentionQuery('');
        }

        if (!selectedChannel) return;

        if (!typingTimeoutRef.current) {
            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            fetch(route('chat.typing', selectedChannel.id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
            }).catch(() => {});

            typingTimeoutRef.current = setTimeout(() => {
                typingTimeoutRef.current = null;
            }, 3000);
        }
    };

    const handleSelectMention = (candidate: { id: number; name: string }) => {
        if (mentionStartIndex === null || !chatInputRef.current) return;

        const cursorPos = chatInputRef.current.selectionStart ?? inputText.length;
        const beforeMention = inputText.substring(0, mentionStartIndex);
        const afterMention = inputText.substring(cursorPos);

        const mentionText = `@${candidate.name} `;
        const updatedVal = beforeMention + mentionText + afterMention;

        setInputText(updatedVal);
        setPendingMentions((prev) => Array.from(new Set([...prev, candidate.id])));
        setMentionMenuOpen(false);
        setMentionStartIndex(null);
        setMentionQuery('');

        const newPos = beforeMention.length + mentionText.length;
        setTimeout(() => {
            if (chatInputRef.current) {
                chatInputRef.current.focus();
                chatInputRef.current.setSelectionRange(newPos, newPos);
            }
        }, 10);
    };

    const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!mentionMenuOpen || filteredMentionCandidates.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setMentionSelectedIndex((prev) => (prev + 1) % filteredMentionCandidates.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setMentionSelectedIndex((prev) => (prev - 1 + filteredMentionCandidates.length) % filteredMentionCandidates.length);
        } else if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            const picked = filteredMentionCandidates[mentionSelectedIndex];
            if (picked) {
                handleSelectMention(picked);
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setMentionMenuOpen(false);
        }
    };

    // Fetch members for channel
    const fetchChannelMembers = async () => {
        if (!selectedChannel) return;
        setLoadingMembers(true);
        try {
            const res = await fetch(route('chat.members', selectedChannel.id), {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                setChannelMembers(data.members || []);
                setAvailableUsers(data.all_users || []);
                setCanManageMembers(Boolean(data.can_manage));
            }
        } catch {
            // Ignore
        } finally {
            setLoadingMembers(false);
        }
    };

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedChannel || !selectedUserToAdd || memberActionLoading) return;
        setMemberActionLoading(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('chat.add-member', selectedChannel.id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ user_id: Number(selectedUserToAdd) }),
            });
            if (res.ok) {
                setSelectedUserToAdd('');
                fetchChannelMembers();
                fetchMessages(selectedChannel.id, true);
            }
        } catch {
            // Error
        } finally {
            setMemberActionLoading(false);
        }
    };

    const handleRemoveMember = async (targetUserId: number) => {
        if (!selectedChannel || memberActionLoading) return;
        if (!confirm('Are you sure you want to remove this staff member from the group?')) return;
        setMemberActionLoading(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('chat.remove-member', [selectedChannel.id, targetUserId]), {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
            });
            if (res.ok) {
                fetchChannelMembers();
                fetchMessages(selectedChannel.id, true);
            }
        } catch {
            // Error
        } finally {
            setMemberActionLoading(false);
        }
    };

    // Initial load & Polling / Sync Heartbeat
    useEffect(() => {
        if (!isOpen) return;
        fetchChannels();
    }, [isOpen, fetchChannels]);

    useEffect(() => {
        if (!initialChannelId) return;
        if (channels.length > 0) {
            const target = channels.find((c) => c.id === initialChannelId);
            if (target && selectedChannel?.id !== initialChannelId) {
                setSelectedChannel(target);
            }
        }
    }, [initialChannelId, channels, selectedChannel?.id]);

    const activeChannelId = selectedChannel?.id;

    useEffect(() => {
        if (!activeChannelId || !isOpen) return;
        fetchMessages(activeChannelId);

        // Low-latency sync heartbeat every 2.5s while drawer is open
        const interval = setInterval(() => {
            syncActiveChannel(activeChannelId);
        }, 2500);

        return () => clearInterval(interval);
    }, [activeChannelId, isOpen, fetchMessages, syncActiveChannel]);

    useEffect(() => {
        if (!isOpen) return;
        scrollToBottom('auto');
        const t1 = setTimeout(() => scrollToBottom('auto'), 80);
        const t2 = setTimeout(() => scrollToBottom('smooth'), 250);
        const t3 = setTimeout(() => scrollToBottom('smooth'), 450);

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
        };
    }, [isOpen, activeChannelId, scrollToBottom]);

    const prevMsgCountRef = useRef(0);
    useEffect(() => {
        if (messages.length > 0 && messages.length !== prevMsgCountRef.current) {
            prevMsgCountRef.current = messages.length;
            scrollToBottom('auto');
            const timer = setTimeout(() => scrollToBottom('smooth'), 50);
            return () => clearTimeout(timer);
        }
        prevMsgCountRef.current = messages.length;
    }, [messages.length, scrollToBottom]);

    // File attachment handler
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setAttachment(file);
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = () => setAttachmentPreview(reader.result as string);
            reader.readAsDataURL(file);
        } else {
            setAttachmentPreview(null);
        }
    };

    const clearAttachment = () => {
        setAttachment(null);
        setAttachmentPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (docInputRef.current) docInputRef.current.value = '';
    };

    // Rename Channel Tab Handler
    const handleStartRename = (channel: ChatChannel) => {
        setRenameChannelInput(channel.name);
        setRenameModalOpen(true);
    };

    const handleSaveRename = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedChannel || !renameChannelInput.trim() || renamingLoading) return;
        const newName = renameChannelInput.trim();
        if (newName === selectedChannel.name) {
            setRenameModalOpen(false);
            return;
        }

        setRenamingLoading(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('chat.update-channel', selectedChannel.id), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ name: newName }),
            });

            if (res.ok) {
                setChannels((prev) =>
                    prev.map((c) => (c.id === selectedChannel.id ? { ...c, name: newName } : c))
                );
                setSelectedChannel((prev) => (prev ? { ...prev, name: newName } : null));
                setRenameModalOpen(false);
                fetchMessages(selectedChannel.id, true);
            }
        } catch {
            // Error
        } finally {
            setRenamingLoading(false);
        }
    };

    // Message Editing Handlers
    const handleStartEditMessage = (msg: ChatMessage) => {
        setEditingMessageId(msg.id);
        setEditMessageInput(msg.message);
    };

    const handleCancelEditMessage = () => {
        setEditingMessageId(null);
        setEditMessageInput('');
    };

    const handleSaveEditMessage = async (msgId: number) => {
        if (!selectedChannel || !editMessageInput.trim() || savingEditLoading) return;
        setSavingEditLoading(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('chat.update-message', [selectedChannel.id, msgId]), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ message: editMessageInput.trim() }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data.message) {
                    setMessages((prev) =>
                        prev.map((m) =>
                            m.id === msgId
                                ? { ...m, message: data.message.message, updated_at: data.message.updated_at }
                                : m
                        )
                    );
                }
                setEditingMessageId(null);
                setEditMessageInput('');
            }
        } catch {
            // Error
        } finally {
            setSavingEditLoading(false);
        }
    };

    // Send Message with Optimistic UI & WhatsApp status
    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!inputText.trim() && !attachment) || !selectedChannel || sending) return;

        const messageText = inputText.trim();
        const attachedFile = attachment;
        const attachedPreview = attachmentPreview;
        const currentMentions = [...pendingMentions];

        setInputText('');
        clearAttachment();
        setPendingMentions([]);
        setMentionMenuOpen(false);

        // Optimistic UI Message
        const tempId = `temp-${Date.now()}`;
        const optimisticMsg: ChatMessage = {
            id: tempId as unknown as number,
            channel_id: selectedChannel.id,
            message: messageText || (attachedFile ? `Attached ${attachedFile.name}` : ''),
            attachment_url: attachedPreview || undefined,
            attachment_name: attachedFile?.name,
            attachment_type: attachedFile
                ? attachedFile.type.startsWith('image/')
                    ? 'image'
                    : attachedFile.type.startsWith('audio/')
                    ? 'audio'
                    : 'document'
                : undefined,
            status: 'sending',
            mentions: currentMentions.length > 0 ? currentMentions : undefined,
            created_at: new Date().toISOString(),
            user: {
                id: currentUser.id,
                name: currentUser.name,
                role: currentUser.role,
                avatar: currentUser.avatar,
                department: currentUser.department,
                is_online: true,
            },
        };

        setMessages((prev) => [...prev, optimisticMsg]);
        setTimeout(() => scrollToBottom('smooth'), 50);

        // Check if offline
        if (!navigator.onLine) {
            chatStorage.enqueueOfflineMessage({
                client_temp_id: tempId,
                channel_id: selectedChannel.id,
                message: messageText,
                created_at: new Date().toISOString(),
            });
            return;
        }

        setSending(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
        const formData = new FormData();
        if (messageText) {
            formData.append('message', messageText);
        }
        if (attachedFile) {
            formData.append('attachment', attachedFile);
        }
        currentMentions.forEach((mId) => {
            formData.append('mentions[]', String(mId));
        });

        try {
            const res = await fetch(route('chat.send-message', selectedChannel.id), {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: formData,
            });

            if (res.ok) {
                const data = await res.json();
                if (data.message) {
                    setMessages((prev) =>
                        prev.map((m) => (String(m.id) === tempId ? data.message : m))
                    );
                    prevLatestMsgIdRef.current = data.message.id;
                    setTimeout(() => scrollToBottom('smooth'), 50);
                }
            } else {
                // Keep message but keep it as sending / failed
            }
        } catch {
            // Queue offline if request failed
            chatStorage.enqueueOfflineMessage({
                client_temp_id: tempId,
                channel_id: selectedChannel.id,
                message: messageText,
                created_at: new Date().toISOString(),
            });
        } finally {
            setSending(false);
        }
    };

    const toggleSound = () => {
        setSoundEnabled((prev) => {
            const next = !prev;
            localStorage.setItem('hs_chat_sound', String(next));
            return next;
        });
    };

    // Archive / Unarchive Channel Handler (Except Main Announcements Chat)
    const handleToggleArchive = async (channel: ChatChannel, e?: React.MouseEvent) => {
        if (e) {
            e.stopPropagation();
        }
        if (channel.type === 'general' || channel.slug === 'general' || archivingChannelId === channel.id) {
            return;
        }

        setArchivingChannelId(channel.id);
        const targetState = !channel.is_archived;
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        // Optimistic UI state update
        setChannels((prev) =>
            prev.map((c) => (c.id === channel.id ? { ...c, is_archived: targetState } : c))
        );
        if (selectedChannel?.id === channel.id) {
            setSelectedChannel((prev) => (prev ? { ...prev, is_archived: targetState } : null));
        }

        try {
            const res = await fetch(route('chat.archive', channel.id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ archive: targetState }),
            });

            if (res.ok) {
                const data = await res.json();
                setChannels((prev) =>
                    prev.map((c) => (c.id === channel.id ? { ...c, is_archived: Boolean(data.is_archived) } : c))
                );
                if (selectedChannel?.id === channel.id) {
                    setSelectedChannel((prev) => (prev ? { ...prev, is_archived: Boolean(data.is_archived) } : null));
                }
            } else {
                await fetchChannels();
            }
        } catch {
            await fetchChannels();
        } finally {
            setArchivingChannelId(null);
        }
    };

    // Filter channels & jobs
    const query = sidebarSearch.toLowerCase().trim();

    const archivedCount = channels.filter(
        (c) => c.is_archived && c.type !== 'general' && c.slug !== 'general'
    ).length;

    const filteredChannels = channels.filter((c) => {
        const isArchived = Boolean(c.is_archived) && c.type !== 'general' && c.slug !== 'general';

        if (filterTab === 'archived') {
            if (!isArchived) return false;
        } else {
            // Active tabs ('all', 'direct', 'team', 'job', 'general') hide archived channels
            if (isArchived) return false;

            if (filterTab === 'general' && c.type !== 'general') return false;
            if (filterTab === 'team' && c.type !== 'team') return false;
            if (filterTab === 'job' && c.type !== 'job') return false;
            if (filterTab === 'direct' && c.type !== 'direct') return false;
        }

        if (query) {
            const matchName = c.name.toLowerCase().includes(query);
            const matchDesc = c.description?.toLowerCase().includes(query);
            const matchJob = c.job_ticket?.job_number.toLowerCase().includes(query);
            const matchUser = c.direct_user?.name.toLowerCase().includes(query);
            return matchName || matchDesc || matchJob || matchUser;
        }
        return true;
    });

    const filteredAvailableUsers = availableUsers.filter((u) => {
        if (!directSearch.trim()) return true;
        const q = directSearch.toLowerCase().trim();
        return (
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q) ||
            u.department?.toLowerCase().includes(q)
        );
    });

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex justify-end">
                {/* Backdrop Overlay */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={onClose}
                    className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 cursor-pointer"
                    title="Click outside to close chat"
                />

                {/* Main Split Chat Window (Wider for Inside Sidebar) */}
                <motion.aside
                    initial={{ x: '100%', opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: '100%', opacity: 0 }}
                    transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                    onAnimationComplete={() => scrollToBottom('auto')}
                    onClick={(e) => e.stopPropagation()}
                    className="relative w-full sm:w-[780px] md:w-[900px] lg:w-[1000px] max-w-full h-full sm:h-[94vh] sm:my-auto sm:mr-4 rounded-none sm:rounded-3xl bg-card border-l sm:border border-border/80 shadow-2xl flex flex-col md:flex-row overflow-hidden z-50"
                >
                    {/* INSIDE SIDEBAR: Channel & Direct & Job Picker */}
                    <div
                        className={`w-full md:w-72 lg:w-80 shrink-0 border-r border-border/70 flex flex-col bg-card/95 z-20 ${
                            mobileSidebarOpen ? 'flex h-full absolute inset-0 md:relative' : 'hidden md:flex'
                        }`}
                    >
                        {/* Sidebar Header */}
                        <div className="p-3.5 border-b border-[#22396F]/40 flex items-center justify-between shrink-0 bg-[#010736] text-[#FCF1D0]">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-xl flex items-center justify-center font-bold shadow-xs shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                    <MessageSquare className="h-4 w-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-[#FCF1D0]">
                                        Conversations
                                    </h4>
                                    <span className="text-[10px] text-[#FCF1D0]/70">
                                        Team &amp; Job Messages
                                    </span>
                                </div>
                            </div>

                            {/* Direct Message Starter Button */}
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => setDirectModalOpen(true)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-[#FCF1D0]"
                                    title="Start Direct 1-to-1 Chat"
                                >
                                    <UserPlus className="h-4 w-4" />
                                </button>

                                {/* Mobile Close Sidebar Button */}
                                <button
                                    type="button"
                                    onClick={() => setMobileSidebarOpen(false)}
                                    className="md:hidden p-1.5 rounded-lg hover:bg-white/10 text-[#FCF1D0]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {/* Search Toolbar */}
                        <div className="p-3 border-b border-border/60 bg-accent/20 space-y-2 shrink-0">
                            <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={sidebarSearch}
                                    onChange={(e) => setSidebarSearch(e.target.value)}
                                    placeholder="Search chats, colleagues, job #..."
                                    className="w-full h-8 pl-8 pr-7 rounded-xl border border-border/70 bg-background/90 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                                {sidebarSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setSidebarSearch('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                )}
                            </div>

                            {/* Category Filter Pills (WhatsApp Style) */}
                            <div className="grid grid-cols-6 gap-1 p-0.5 rounded-xl bg-background/60 border border-border/60 text-[10px] font-bold">
                                {(
                                    [
                                        { id: 'all', label: 'All' },
                                        { id: 'direct', label: 'Direct' },
                                        { id: 'job', label: 'Jobs' },
                                        { id: 'team', label: 'Squads' },
                                        { id: 'general', label: 'Main' },
                                        {
                                            id: 'archived',
                                            label: archivedCount > 0 ? `Arch (${archivedCount})` : 'Arch',
                                        },
                                    ] as const
                                ).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setFilterTab(tab.id)}
                                        className={`py-1 rounded-lg transition-all text-center truncate ${
                                            filterTab === tab.id
                                                ? 'bg-[#22396F] text-[#FCF1D0] font-black shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                        title={tab.id === 'archived' ? `Archived Chats (${archivedCount})` : undefined}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Scrollable Channels & Jobs List */}
                        <div className="flex-1 overflow-y-auto divide-y divide-border/40 p-2 space-y-1">
                            {/* WhatsApp-Style Archived Chats Row Banner (When in active tab and has archived channels) */}
                            {archivedCount > 0 && filterTab !== 'archived' && (
                                <button
                                    type="button"
                                    onClick={() => setFilterTab('archived')}
                                    className="w-full px-3 py-2 rounded-xl text-left transition-all flex items-center justify-between bg-[#22396F]/10 hover:bg-[#22396F]/20 border border-[#22396F]/30 text-xs font-bold text-foreground mb-1 group cursor-pointer"
                                >
                                    <div className="flex items-center gap-2">
                                        <Archive className="h-4 w-4 text-[#22396F] dark:text-[#FCF1D0]" />
                                        <span>Archived Chats</span>
                                    </div>
                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#22396F] text-[#FCF1D0]">
                                        {archivedCount}
                                    </span>
                                </button>
                            )}

                            {/* Active Archived View Notice */}
                            {filterTab === 'archived' && (
                                <div className="px-3 py-2 rounded-xl flex items-center justify-between bg-[#22396F]/15 border border-[#22396F]/30 text-xs mb-1">
                                    <div className="flex items-center gap-2 text-foreground font-bold">
                                        <Archive className="h-4 w-4 text-[#22396F] dark:text-[#FCF1D0]" />
                                        <span>Archived ({filteredChannels.length})</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setFilterTab('all')}
                                        className="text-[11px] font-bold hover:underline text-[#22396F] dark:text-[#FCF1D0] cursor-pointer"
                                    >
                                        Back to Active
                                    </button>
                                </div>
                            )}

                            {/* Active Channels List */}
                            <div className="space-y-1">
                                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                                    <span>
                                        {filterTab === 'archived' ? 'Archived Chats' : 'Channels'} ({filteredChannels.length})
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setDirectModalOpen(true)}
                                        className="text-[10px] font-bold flex items-center gap-0.5 hover:underline text-[#22396F] dark:text-[#FCF1D0]"
                                    >
                                        <Plus className="h-3 w-3" /> New 1-to-1
                                    </button>
                                </div>

                                {filteredChannels.length === 0 ? (
                                    <div className="py-8 text-center px-4 space-y-2">
                                        <div className="h-10 w-10 rounded-xl bg-muted/50 mx-auto flex items-center justify-center text-muted-foreground">
                                            {filterTab === 'archived' ? (
                                                <Archive className="h-5 w-5" />
                                            ) : (
                                                <MessageSquare className="h-5 w-5" />
                                            )}
                                        </div>
                                        <p className="text-xs font-bold text-foreground">
                                            {filterTab === 'archived' ? 'No archived chats' : 'No conversations found.'}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground max-w-xs mx-auto">
                                            {filterTab === 'archived'
                                                ? 'Archived chats stay hidden here until a new message arrives.'
                                                : 'Try adjusting your search or category filter.'}
                                        </p>
                                    </div>
                                ) : (
                                    filteredChannels.map((ch) => {
                                        const isSelected = selectedChannel?.id === ch.id;
                                        const isDirect = ch.type === 'direct';
                                        const directOnline = isDirect && ch.direct_user?.is_online;

                                        return (
                                            <button
                                                key={ch.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedChannel(ch);
                                                    setMobileSidebarOpen(false);
                                                }}
                                                className={`w-full group p-2.5 rounded-xl text-left transition-all flex items-start gap-2.5 relative ${
                                                    isSelected
                                                        ? 'bg-[#22396F]/15 border-l-4 border-[#22396F] shadow-xs'
                                                        : 'hover:bg-accent/25 border-l-4 border-transparent'
                                                }`}
                                            >
                                                {/* Avatar / Icon with Online Presence Dot */}
                                                <div className="relative shrink-0">
                                                    <div
                                                        className={`h-8 w-8 rounded-xl overflow-hidden flex items-center justify-center shrink-0 border text-xs font-bold ${
                                                            isSelected
                                                                ? 'bg-[#22396F] border-[#22396F] text-[#FCF1D0]'
                                                                : 'bg-muted/50 border-border/60 text-muted-foreground'
                                                        }`}
                                                    >
                                                        {ch.type === 'general' && <Sparkles className="h-4 w-4" />}
                                                        {ch.type === 'team' && <Users className="h-4 w-4" />}
                                                        {ch.type === 'job' && <Briefcase className="h-4 w-4" />}
                                                        {ch.type === 'direct' && (
                                                            ch.direct_user?.avatar ? (
                                                                <img src={ch.direct_user.avatar} alt={ch.direct_user.name} className="h-full w-full object-cover rounded-xl" />
                                                            ) : (
                                                                <span>{ch.direct_user?.name?.charAt(0) || ch.name.charAt(0)}</span>
                                                            )
                                                        )}
                                                    </div>
                                                    {isDirect && (
                                                        <span
                                                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${
                                                                directOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                                            }`}
                                                            title={directOnline ? 'Online now' : 'Offline'}
                                                        />
                                                    )}
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="text-xs font-bold text-foreground truncate">
                                                            {ch.name}
                                                        </span>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            {ch.type !== 'general' && ch.slug !== 'general' && (
                                                                <span
                                                                    role="button"
                                                                    tabIndex={0}
                                                                    onClick={(e) => handleToggleArchive(ch, e)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                                            handleToggleArchive(ch);
                                                                        }
                                                                    }}
                                                                    className="opacity-0 group-hover:opacity-100 hover:opacity-100 p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground transition-all shrink-0 cursor-pointer"
                                                                    title={ch.is_archived ? 'Restore to active chats' : 'Archive chat'}
                                                                >
                                                                    {ch.is_archived ? (
                                                                        <ArchiveRestore className="h-3 w-3" />
                                                                    ) : (
                                                                        <Archive className="h-3 w-3" />
                                                                    )}
                                                                </span>
                                                            )}
                                                            {ch.unread_count > 0 && (
                                                                <span className="h-4 min-w-[16px] px-1 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 animate-pulse bg-[#22396F] text-[#FCF1D0]">
                                                                    {ch.unread_count}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                                                        {ch.latest_message
                                                            ? `${ch.latest_message.sender_name}: ${ch.latest_message.message}`
                                                            : ch.description || 'No messages yet'}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>

                    {/* MAIN CONVERSATION PANE */}
                    <div className="flex-1 flex flex-col h-full overflow-hidden bg-background/50">
                        {/* Conversation Header */}
                        <div className="px-4 py-3.5 border-b border-[#22396F]/40 flex items-center justify-between shrink-0 shadow-md bg-[#010736] text-[#FCF1D0]">
                            <div className="flex items-center gap-2.5 min-w-0">
                                {/* Mobile Sidebar Drawer Toggle */}
                                <button
                                    type="button"
                                    onClick={() => setMobileSidebarOpen(true)}
                                    className="md:hidden p-1.5 rounded-lg hover:bg-white/10 shrink-0 relative text-[#FCF1D0]"
                                    title="Choose Chat Room"
                                >
                                    <Menu className="h-5 w-5" />
                                    {totalUnread > 0 && (
                                        <span className="absolute top-0.5 right-0.5 flex h-2.5 w-2.5">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-[#22396F]" />
                                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 animate-pulse bg-[#22396F]" />
                                        </span>
                                    )}
                                </button>

                                <div className="relative shrink-0">
                                    <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center shadow-md font-bold shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                        {selectedChannel?.type === 'general' && <Sparkles className="h-5 w-5" />}
                                        {selectedChannel?.type === 'team' && <Users className="h-5 w-5" />}
                                        {selectedChannel?.type === 'job' && <Briefcase className="h-5 w-5" />}
                                        {selectedChannel?.type === 'direct' && (
                                            selectedChannel.direct_user?.avatar ? (
                                                <img src={selectedChannel.direct_user.avatar} alt={selectedChannel.direct_user.name} className="h-full w-full object-cover rounded-xl" />
                                            ) : (
                                                <span>
                                                    {selectedChannel.direct_user?.name?.charAt(0) ||
                                                        selectedChannel.name.charAt(0)}
                                                </span>
                                            )
                                        )}
                                        {!selectedChannel && <MessageSquare className="h-5 w-5" />}
                                    </div>
                                    {selectedChannel?.type === 'direct' && (
                                        <span
                                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card ${
                                                selectedChannel.direct_user?.is_online ? 'bg-emerald-500' : 'bg-slate-400'
                                            }`}
                                        />
                                    )}
                                </div>

                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <h3 className="text-sm font-black tracking-tight truncate text-[#FCF1D0]">
                                            {selectedChannel ? `#${selectedChannel.name}` : 'HS Team Chat'}
                                        </h3>
                                        {selectedChannel && selectedChannel.type !== 'direct' && (
                                            <button
                                                type="button"
                                                onClick={() => handleStartRename(selectedChannel)}
                                                className="p-1 rounded hover:bg-white/10 transition-colors shrink-0 text-[#FCF1D0]/70 hover:text-[#FCF1D0]"
                                                title="Rename chat tab"
                                            >
                                                <Pencil className="h-3 w-3" />
                                            </button>
                                        )}

                                        {/* Direct Job Link if Job Channel */}
                                        {selectedChannel?.type === 'job' && selectedChannel.job_ticket && (
                                            <a
                                                href={route('jobs.show', selectedChannel.job_ticket.id)}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-1 hover:opacity-90 transition-opacity shrink-0 bg-[#22396F] text-[#FCF1D0]"
                                                title="Open Job Ticket Details"
                                            >
                                                <span>View Job</span>
                                                <ExternalLink className="h-2.5 w-2.5" />
                                            </a>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 text-[11px] text-[#FCF1D0]/75">
                                        <span className="truncate max-w-[200px] sm:max-w-[280px]">
                                            {selectedChannel?.type === 'direct'
                                                ? selectedChannel.direct_user?.is_online
                                                    ? '🟢 Active now'
                                                    : '⚪ Offline'
                                                : selectedChannel?.description || 'Company-wide coordination & work order discussions'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {/* Manage Members Button (For group/squad/job channels) */}
                                {selectedChannel && selectedChannel.type !== 'direct' && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            fetchChannelMembers();
                                            setMembersModalOpen(true);
                                        }}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold hover:bg-white/10 transition-colors flex items-center gap-1.5 text-[#FCF1D0]"
                                        title="View & manage group members"
                                    >
                                        <Users className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Staff</span>
                                    </button>
                                )}

                                {/* Archive / Unarchive Button (Non-general channels only) */}
                                {selectedChannel && selectedChannel.type !== 'general' && selectedChannel.slug !== 'general' && (
                                    <button
                                        type="button"
                                        onClick={() => handleToggleArchive(selectedChannel)}
                                        disabled={archivingChannelId === selectedChannel.id}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold hover:bg-white/10 transition-colors flex items-center gap-1.5 text-[#FCF1D0] cursor-pointer"
                                        title={selectedChannel.is_archived ? 'Restore to active chats' : 'Archive this chat (auto-unarchives on new message)'}
                                    >
                                        {selectedChannel.is_archived ? (
                                            <>
                                                <ArchiveRestore className="h-3.5 w-3.5" />
                                                <span className="hidden sm:inline">Unarchive</span>
                                            </>
                                        ) : (
                                            <>
                                                <Archive className="h-3.5 w-3.5" />
                                                <span className="hidden sm:inline">Archive</span>
                                            </>
                                        )}
                                    </button>
                                )}

                                {/* Sound Toggle */}
                                <button
                                    type="button"
                                    onClick={toggleSound}
                                    className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer text-[#FCF1D0]"
                                    title={soundEnabled ? 'Mute notification sound' : 'Enable notification sound'}
                                >
                                    {soundEnabled ? (
                                        <Volume2 className="h-4 w-4" />
                                    ) : (
                                        <VolumeX className="h-4 w-4 text-rose-400" />
                                    )}
                                </button>

                                {/* Close Button */}
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer text-[#FCF1D0]"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {/* Archived Chat Status Banner */}
                        {selectedChannel?.is_archived && selectedChannel.type !== 'general' && selectedChannel.slug !== 'general' && (
                            <div className="px-4 py-2 bg-[#22396F]/15 border-b border-[#22396F]/30 text-xs font-medium text-foreground flex items-center justify-between shrink-0">
                                <div className="flex items-center gap-2 text-muted-foreground">
                                    <Archive className="h-3.5 w-3.5 text-[#22396F] dark:text-[#FCF1D0] shrink-0" />
                                    <span>This chat is archived. It will automatically return to active if a new message arrives.</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleToggleArchive(selectedChannel)}
                                    className="text-[11px] font-bold text-[#22396F] dark:text-[#FCF1D0] hover:underline cursor-pointer shrink-0 ml-2"
                                >
                                    Unarchive
                                </button>
                            </div>
                        )}

                        {/* Offline Alert Bar */}
                        {!isOnlineState && (
                            <div className="px-4 py-1.5 bg-amber-500/20 border-b border-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-2">
                                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                                <span>You are currently offline. Outgoing messages are cached locally and will sync when reconnected.</span>
                            </div>
                        )}

                        {/* Messages Scroll Area */}
                        <div ref={messagesContainerRef} className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-background/40">
                            {loadingMessages && messages.length === 0 ? (
                                <div className="flex items-center justify-center h-48 text-muted-foreground text-xs font-medium">
                                    Loading conversation...
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="text-center py-16 px-4 space-y-2">
                                    <div className="h-12 w-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center text-muted-foreground">
                                        <MessageSquare className="h-6 w-6" />
                                    </div>
                                    <h4 className="text-sm font-bold text-foreground">No messages yet</h4>
                                    <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                                        Start the conversation in #{selectedChannel?.name || 'this channel'}. All assigned team members will receive instant alerts.
                                    </p>
                                </div>
                            ) : (
                                messages.map((msg, index) => {
                                    const isMe = msg.user.id === currentUser.id;
                                    const showAvatar =
                                        index === 0 || messages[index - 1]?.user.id !== msg.user.id;

                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                                        >
                                            {!isMe && (
                                                <div className="w-7 h-7 shrink-0 overflow-hidden rounded-full">
                                                    {showAvatar && (
                                                        <Avatar className="h-7 w-7 ring-1 ring-border shrink-0 overflow-hidden rounded-full">
                                                            <AvatarImage
                                                                src={msg.user.avatar || undefined}
                                                                alt={msg.user.name}
                                                                className="object-cover h-full w-full"
                                                            />
                                                            <AvatarFallback className="text-[10px] font-bold bg-[#22396F] text-[#FCF1D0]">
                                                                {msg.user.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                    )}
                                                </div>
                                            )}

                                            <div
                                                className={`max-w-[82%] sm:max-w-[76%] rounded-2xl p-3 shadow-xs space-y-1 ${
                                                    isMe
                                                        ? 'rounded-br-xs bg-[#22396F] text-[#FCF1D0]'
                                                        : 'rounded-bl-xs bg-card dark:bg-[#0D1C42] text-foreground dark:text-[#FCF1D0] border border-border/80 dark:border-[#22396F]/40'
                                                }`}
                                            >
                                                {!isMe && showAvatar && (
                                                    <div className="flex items-center gap-1.5 mb-1">
                                                        <span className="text-[11px] font-extrabold truncate">
                                                            {msg.user.name}
                                                        </span>
                                                        <span className="text-[9px] uppercase px-1 rounded bg-black/20 font-bold">
                                                            {msg.user.role}
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Image Attachment */}
                                                {msg.attachment_url && msg.attachment_type === 'image' && (
                                                    <div className="rounded-xl overflow-hidden my-1 max-h-56">
                                                        <a href={msg.attachment_url} target="_blank" rel="noopener noreferrer">
                                                            <img
                                                                src={msg.attachment_url}
                                                                alt={msg.attachment_name || 'Attached photo'}
                                                                className="w-full h-auto object-cover hover:opacity-90 transition-opacity"
                                                            />
                                                        </a>
                                                    </div>
                                                )}

                                                {/* Document / File Attachment */}
                                                {msg.attachment_url && msg.attachment_type !== 'image' && (
                                                    <div className="my-1.5">
                                                        <a
                                                            href={msg.attachment_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            download={msg.attachment_name || true}
                                                            className="flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-semibold transition-all bg-black/20 hover:bg-black/30 text-inherit"
                                                        >
                                                            <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-white/20">
                                                                <FileText className="h-4 w-4" />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate font-bold text-xs">
                                                                    {msg.attachment_name || 'Attached File'}
                                                                </p>
                                                                <p className="text-[10px] opacity-80 flex items-center gap-1">
                                                                    <Download className="h-3 w-3" /> Click to download
                                                                </p>
                                                            </div>
                                                        </a>
                                                    </div>
                                                )}

                                                {/* Text message or Inline Editor */}
                                                {editingMessageId === msg.id ? (
                                                    <div className="space-y-2 py-1">
                                                        <textarea
                                                            value={editMessageInput}
                                                            onChange={(e) => setEditMessageInput(e.target.value)}
                                                            rows={2}
                                                            className="w-full p-2 rounded-xl text-xs bg-black/25 text-inherit border border-white/20 focus:outline-none focus:ring-1 focus:ring-white resize-none"
                                                            placeholder="Edit your message..."
                                                            autoFocus
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                                    e.preventDefault();
                                                                    handleSaveEditMessage(msg.id);
                                                                } else if (e.key === 'Escape') {
                                                                    handleCancelEditMessage();
                                                                }
                                                            }}
                                                        />
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={handleCancelEditMessage}
                                                                disabled={savingEditLoading}
                                                                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-white/20 transition-colors"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSaveEditMessage(msg.id)}
                                                                disabled={!editMessageInput.trim() || savingEditLoading}
                                                                className="px-2.5 py-1 rounded-lg text-[10px] font-black shadow-xs transition-opacity disabled:opacity-50 flex items-center gap-1 bg-[#22396F] text-[#FCF1D0]"
                                                            >
                                                                {savingEditLoading && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                                                                <span>Save</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="group/msg relative">
                                                        {msg.message && (
                                                            <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                                                {renderMessageText(msg.message)}
                                                            </p>
                                                        )}

                                                        {/* Edit action button for user's own message */}
                                                        {isMe && typeof msg.id === 'number' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleStartEditMessage(msg)}
                                                                className="opacity-0 group-hover/msg:opacity-100 transition-opacity absolute -top-1 -right-1 p-1 rounded-md bg-black/40 hover:bg-black/60 text-white cursor-pointer"
                                                                title="Edit message"
                                                            >
                                                                <Pencil className="h-2.5 w-2.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Timestamp & WhatsApp Status Ticks */}
                                                <div className="text-[9px] text-right opacity-80 flex items-center justify-end gap-1.5">
                                                    {msg.updated_at && msg.updated_at !== msg.created_at && (
                                                        <span className="italic opacity-80">(edited)</span>
                                                    )}
                                                    <span>{formatTimeAgo(msg.created_at)}</span>

                                                    {/* WhatsApp Delivery Status Indicator */}
                                                    {isMe && (
                                                        <span className="inline-flex items-center ml-0.5" title={`Status: ${msg.status || 'sent'}`}>
                                                            {(!msg.status || msg.status === 'sending') && (
                                                                <Clock className="h-2.5 w-2.5 opacity-60 animate-pulse" />
                                                            )}
                                                            {msg.status === 'sent' && (
                                                                <Check className="h-3 w-3 opacity-70" />
                                                            )}
                                                            {msg.status === 'delivered' && (
                                                                <CheckCheck className="h-3 w-3 opacity-70" />
                                                            )}
                                                            {msg.status === 'read' && (
                                                                <CheckCheck
                                                                    className="h-3 w-3 font-bold"
                                                                    style={{ color: '#FCF1D0' }}
                                                                />
                                                            )}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Seen By Readers Pill */}
                                                {msg.seen_by && msg.seen_by.length > 0 && (
                                                    <div className="flex items-center justify-end gap-1 pt-0.5 border-t border-white/10 dark:border-white/5 mt-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSeenByModalMessage(msg)}
                                                            className="inline-flex items-center -space-x-1.5 hover:opacity-100 transition-opacity cursor-pointer group/seen p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                                                            title={`Seen by: ${msg.seen_by.map((s) => s.name).join(', ')} (Click to view)`}
                                                        >
                                                            {msg.seen_by.slice(0, 3).map((reader) => (
                                                                 <Avatar
                                                                    key={reader.id}
                                                                    className="h-4 w-4 ring-1 ring-background shadow-xs shrink-0 overflow-hidden rounded-full"
                                                                >
                                                                    <AvatarImage
                                                                        src={reader.avatar || undefined}
                                                                        alt={reader.name}
                                                                        className="object-cover h-full w-full"
                                                                    />
                                                                    <AvatarFallback className="text-[7px] bg-[#22396F] text-[#FCF1D0] font-black">
                                                                        {reader.name.charAt(0)}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                            ))}
                                                            {msg.seen_by.length > 3 && (
                                                                <span className="h-4 min-w-4 px-1 rounded-full text-[8px] font-black bg-black/50 text-[#FCF1D0] ring-1 ring-background flex items-center justify-center">
                                                                    +{msg.seen_by.length - 3}
                                                                </span>
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSeenByModalMessage(msg)}
                                                            className="text-[8px] opacity-75 hover:opacity-100 transition-opacity underline cursor-pointer"
                                                        >
                                                            Seen by {msg.seen_by.length}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Ephemeral Typing Indicators ("John is typing...") */}
                        {typingUsers.length > 0 && (
                            <div className="px-4 py-1.5 text-[11px] text-muted-foreground flex items-center gap-1.5 bg-accent/20 border-t border-border/40">
                                <span className="flex items-center gap-0.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                                </span>
                                <span className="font-semibold text-foreground">
                                    {typingUsers.map((u) => u.name).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
                                </span>
                            </div>
                        )}

                        {/* Attachment Preview Bar */}
                        {attachment && (
                            <div className="px-4 py-2 border-t border-border/80 bg-accent/30 flex items-center justify-between">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {attachmentPreview ? (
                                        <img
                                            src={attachmentPreview}
                                            alt="Preview"
                                            className="h-10 w-10 rounded-lg object-cover ring-1 ring-border shrink-0"
                                        />
                                    ) : (
                                        <div className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                            <FileText className="h-5 w-5" />
                                        </div>
                                    )}
                                    <div className="text-xs min-w-0">
                                        <p className="font-semibold text-foreground truncate max-w-[200px] sm:max-w-[260px]">
                                            {attachment.name}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                                            <span>{formatFileSize(attachment.size)}</span>
                                            <span>• Ready to send</span>
                                        </p>
                                    </div>
                                </div>
                                <Button size="icon" variant="ghost" className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground" onClick={clearAttachment}>
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        )}

                        {/* Input Composer Form */}
                        <form
                            onSubmit={handleSendMessage}
                            className="p-3 border-t border-border/80 bg-card flex items-center gap-1.5 shrink-0"
                        >
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                accept="image/*"
                                className="hidden"
                            />
                            <input
                                type="file"
                                ref={docInputRef}
                                onChange={handleFileChange}
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip,.rar,.7z,.ai,.eps,.psd,image/*"
                                className="hidden"
                            />

                            {/* Attach File Button */}
                            <button
                                type="button"
                                onClick={() => docInputRef.current?.click()}
                                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
                                title="Upload File (PDF, DOCX, XLSX, ZIP, AI, etc.)"
                            >
                                <Paperclip className="h-5 w-5 text-[#22396F] dark:text-[#FCF1D0]" />
                            </button>

                            {/* Attach Photo Button */}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
                                title="Upload Photo or Job Site Proof"
                            >
                                <ImageIcon className="h-5 w-5 text-[#22396F] dark:text-[#FCF1D0]" />
                            </button>

                            <div className="relative flex-1">
                                {/* Autocomplete Mention Popover */}
                                {mentionMenuOpen && filteredMentionCandidates.length > 0 && (
                                    <div className="absolute left-0 bottom-full mb-2 w-full sm:max-w-md bg-card/98 dark:bg-[#0D1C42]/98 backdrop-blur-xl border border-border/80 dark:border-[#22396F]/60 rounded-2xl shadow-2xl overflow-hidden z-50 divide-y divide-border/50 animate-in fade-in zoom-in-95 duration-150">
                                        <div className="p-2.5 bg-muted/40 dark:bg-[#010736]/40 border-b border-border/60 flex items-center justify-between text-xs">
                                            <span className="font-extrabold text-foreground flex items-center gap-1.5">
                                                <AtSign className="h-3.5 w-3.5 text-primary" />
                                                <span>Tag Team Member or Staff</span>
                                            </span>
                                            <span className="text-[10px] text-muted-foreground hidden sm:inline">
                                                Use ↑↓ to navigate, Enter to tag
                                            </span>
                                        </div>

                                        <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
                                            {filteredMentionCandidates.map((candidate, idx) => {
                                                const isSelected = idx === mentionSelectedIndex;
                                                const initials = candidate.name
                                                    .split(' ')
                                                    .map((n) => n[0])
                                                    .join('')
                                                    .toUpperCase()
                                                    .substring(0, 2);
                                                const isAdmin = candidate.role === 'admin';

                                                return (
                                                    <button
                                                        key={`${candidate.id}-${idx}`}
                                                        type="button"
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            handleSelectMention(candidate);
                                                        }}
                                                        className={`w-full flex items-center justify-between gap-3 p-2 rounded-xl text-left transition-colors cursor-pointer text-xs ${
                                                            isSelected
                                                                ? 'bg-[#22396F]/20 text-[#22396F] dark:text-[#FCF1D0]'
                                                                : 'hover:bg-accent/50 text-foreground'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <Avatar className="h-7 w-7 text-[10px] font-bold ring-1 ring-border/80 shrink-0">
                                                                <AvatarImage src={candidate.avatar || undefined} alt={candidate.name} className="object-cover" />
                                                                <AvatarFallback
                                                                    className={
                                                                        isAdmin
                                                                            ? 'bg-[#010736] text-[#FCF1D0] font-bold'
                                                                            : 'bg-[#22396F] text-[#FCF1D0] font-bold'
                                                                    }
                                                                >
                                                                    {initials}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="font-bold text-foreground truncate">
                                                                        {candidate.name}
                                                                    </span>
                                                                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${
                                                                        isAdmin
                                                                            ? 'bg-[#B91C1C]/15 text-[#B91C1C] dark:text-red-400 border-[#B91C1C]/25'
                                                                            : 'bg-[#EA580C]/15 text-[#EA580C] dark:text-orange-400 border-[#EA580C]/25'
                                                                    }`}>
                                                                        {isAdmin ? 'Admin' : 'Staff'}
                                                                    </span>
                                                                </div>
                                                                {candidate.department && (
                                                                    <p className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                                                                        <Building2 className="h-3 w-3 shrink-0" />
                                                                        <span>{candidate.department}</span>
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="shrink-0 text-right">
                                                            <span className="text-[10px] font-mono font-semibold text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60">
                                                                @{candidate.name.split(' ')[0]}
                                                            </span>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                <input
                                    ref={chatInputRef}
                                    type="text"
                                    value={inputText}
                                    onChange={handleInputChange}
                                    onKeyDown={handleInputKeyDown}
                                    placeholder={`Message #${selectedChannel?.name || 'team'}... (Type @ to tag)`}
                                    className="w-full h-10 px-3.5 rounded-xl border border-border/80 bg-background text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
                                />
                            </div>

                            <Button
                                type="submit"
                                size="icon"
                                disabled={(!inputText.trim() && !attachment) || sending}
                                className="h-10 w-10 rounded-xl shrink-0 disabled:opacity-40 bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0]"
                            >
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </div>

                    {/* New Direct 1-to-1 Chat Modal */}
                    <AnimatePresence>
                        {directModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-background/98 backdrop-blur-md z-[80] p-4 sm:p-5 flex flex-col"
                            >
                                <div className="flex items-center justify-between pb-3 border-b border-border">
                                    <div className="flex items-center gap-2">
                                        <div className="h-8 w-8 rounded-xl flex items-center justify-center font-bold bg-[#22396F] text-[#FCF1D0]">
                                            <UserPlus className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-foreground">
                                                New Direct Chat
                                            </h4>
                                            <p className="text-[11px] text-muted-foreground">
                                                Choose a colleague for private 1-to-1 coordination
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDirectModalOpen(false)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                {/* Colleague Search Input */}
                                <div className="py-3 border-b border-border/80">
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                        <input
                                            type="text"
                                            value={directSearch}
                                            onChange={(e) => setDirectSearch(e.target.value)}
                                            placeholder="Search by colleague name, role, department..."
                                            autoFocus
                                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-input bg-card text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                        />
                                    </div>
                                </div>

                                {/* Available Users List */}
                                <div className="flex-1 overflow-y-auto divide-y divide-border/60 py-2 space-y-1">
                                    {filteredAvailableUsers.length === 0 ? (
                                        <div className="text-center py-10 text-xs text-muted-foreground">
                                            No team members found matching your search.
                                        </div>
                                    ) : (
                                        filteredAvailableUsers.map((user) => (
                                            <button
                                                key={user.id}
                                                type="button"
                                                onClick={() => handleStartDirectChat(user)}
                                                disabled={directStarting}
                                                className="w-full py-2.5 px-2 rounded-xl flex items-center justify-between text-left hover:bg-accent/40 transition-colors group"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="relative shrink-0">
                                                        <Avatar className="h-8 w-8 ring-1 ring-border shrink-0">
                                                            <AvatarImage src={user.avatar || undefined} alt={user.name} className="object-cover" />
                                                            <AvatarFallback className="text-[10px] font-bold bg-[#22396F] text-[#FCF1D0]">
                                                                {user.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="text-xs font-bold text-foreground truncate group-hover:underline">
                                                                {user.name}
                                                            </p>
                                                            <span className="text-[9px] px-1.5 py-0.2 rounded font-black uppercase bg-accent text-foreground">
                                                                {user.role}
                                                            </span>
                                                        </div>
                                                        <p className="text-[10px] text-muted-foreground truncate">
                                                            {user.department || user.email}
                                                        </p>
                                                    </div>
                                                </div>

                                                <span className="text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                                    <MessageCircle className="h-3 w-3" />
                                                    <span>Chat</span>
                                                </span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Group Members Modal */}
                    <AnimatePresence>
                        {membersModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-background/98 backdrop-blur-md z-[80] p-4 sm:p-5 flex flex-col"
                            >
                                <div className="flex items-center justify-between pb-3 border-b border-border">
                                    <div className="flex items-center gap-2">
                                        <div className="h-8 w-8 rounded-xl flex items-center justify-center font-bold bg-[#22396F] text-[#FCF1D0]">
                                            <Users className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-foreground">
                                                {selectedChannel?.name} Members
                                            </h4>
                                            <p className="text-[11px] text-muted-foreground">
                                                {channelMembers.length} {channelMembers.length === 1 ? 'member' : 'members'} in group
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setMembersModalOpen(false)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                {canManageMembers && (
                                    <form onSubmit={handleAddMember} className="py-3 border-b border-border/80 flex items-center gap-2">
                                        <select
                                            value={selectedUserToAdd}
                                            onChange={(e) => setSelectedUserToAdd(e.target.value)}
                                            className="flex-1 h-9 px-3 rounded-xl border border-input bg-card text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                        >
                                            <option value="">Select staff member to add...</option>
                                            {availableUsers
                                                .filter((u) => !channelMembers.some((m) => m.id === u.id))
                                                .map((u) => (
                                                    <option key={u.id} value={u.id}>
                                                        {u.name} ({u.role.toUpperCase()}) {u.department ? `· ${u.department}` : ''}
                                                    </option>
                                                ))}
                                        </select>
                                        <Button
                                            type="submit"
                                            size="sm"
                                            disabled={!selectedUserToAdd || memberActionLoading}
                                            className="h-9 px-3 rounded-xl text-xs font-bold gap-1 shrink-0 bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0]"
                                        >
                                            <UserPlus className="h-3.5 w-3.5" />
                                            <span>Add</span>
                                        </Button>
                                    </form>
                                )}

                                <div className="flex-1 overflow-y-auto divide-y divide-border/60 py-2 space-y-1">
                                    {loadingMembers ? (
                                        <div className="text-center py-10 text-xs text-muted-foreground">
                                            Loading members...
                                        </div>
                                    ) : channelMembers.length === 0 ? (
                                        <div className="text-center py-10 text-xs text-muted-foreground">
                                            No members found.
                                        </div>
                                    ) : (
                                        channelMembers.map((member) => {
                                            const isSelf = member.id === currentUser.id;
                                            return (
                                                <div key={member.id} className="py-2.5 flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Avatar className="h-8 w-8 ring-1 ring-border shrink-0">
                                                            <AvatarImage src={member.avatar || undefined} alt={member.name} className="object-cover" />
                                                            <AvatarFallback className="text-[10px] font-bold bg-[#22396F] text-[#FCF1D0]">
                                                                {member.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <p className="text-xs font-bold text-foreground truncate">
                                                                    {member.name} {isSelf && '(You)'}
                                                                </p>
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-black uppercase bg-accent text-foreground">
                                                                    {member.role}
                                                                </span>
                                                            </div>
                                                            {member.department && (
                                                                <p className="text-[10px] text-muted-foreground truncate">
                                                                    {member.department}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {(canManageMembers || isSelf) && (
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            disabled={memberActionLoading}
                                                            onClick={() => handleRemoveMember(member.id)}
                                                            className="h-8 px-2 text-[11px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 gap-1"
                                                            title={isSelf ? 'Leave group' : 'Remove from group'}
                                                        >
                                                            <UserMinus className="h-3.5 w-3.5" />
                                                            <span>{isSelf ? 'Leave' : 'Remove'}</span>
                                                        </Button>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Rename Tab Modal */}
                    <AnimatePresence>
                        {renameModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-background/98 backdrop-blur-md z-[80] p-5 flex flex-col justify-center items-center"
                            >
                                <div className="w-full max-w-sm bg-card border border-border p-5 rounded-2xl shadow-2xl space-y-4">
                                    <div className="flex items-center justify-between border-b border-border pb-3">
                                        <div className="flex items-center gap-2">
                                            <div className="h-8 w-8 rounded-xl flex items-center justify-center font-bold shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                                <Pencil className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <h4 className="text-sm font-bold text-foreground">
                                                    Rename Chat Tab
                                                </h4>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Update room title for all team members
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setRenameModalOpen(false)}
                                            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>

                                    <form onSubmit={handleSaveRename} className="space-y-3.5">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-semibold text-foreground">
                                                Chat Tab Name
                                            </label>
                                            <input
                                                type="text"
                                                value={renameChannelInput}
                                                onChange={(e) => setRenameChannelInput(e.target.value)}
                                                placeholder="Enter chat tab name..."
                                                autoFocus
                                                maxLength={100}
                                                required
                                                className="w-full h-10 px-3.5 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                            />
                                        </div>

                                        <div className="flex items-center justify-end gap-2 pt-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setRenameModalOpen(false)}
                                                disabled={renamingLoading}
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                size="sm"
                                                disabled={!renameChannelInput.trim() || renamingLoading}
                                                className="font-bold gap-1.5 bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0]"
                                            >
                                                {renamingLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                                <span>Save Name</span>
                                            </Button>
                                        </div>
                                    </form>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* "Seen By" Readers Detail Modal */}
                    <AnimatePresence>
                        {seenByModalMessage && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[120] flex items-center justify-center p-4"
                                onClick={() => setSeenByModalMessage(null)}
                            >
                                <motion.div
                                    initial={{ scale: 0.95, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.95, opacity: 0 }}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-full max-w-sm rounded-2xl bg-card border border-border shadow-2xl p-4 sm:p-5 space-y-4 max-h-[80vh] flex flex-col"
                                >
                                    <div className="flex items-center justify-between pb-2 border-b border-border/80">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center">
                                                <CheckCheck className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <h4 className="text-sm font-black text-foreground">
                                                    Message Read By ({seenByModalMessage.seen_by?.length || 0})
                                                </h4>
                                                <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                                                    {seenByModalMessage.message || 'Attached Media'}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSeenByModalMessage(null)}
                                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>

                                    <div className="space-y-1.5 overflow-y-auto max-h-72 pr-1">
                                        {seenByModalMessage.seen_by && seenByModalMessage.seen_by.length > 0 ? (
                                            seenByModalMessage.seen_by.map((reader) => (
                                                <div
                                                    key={reader.id}
                                                    className="flex items-center justify-between gap-3 p-2 rounded-xl bg-accent/20 border border-border/40 text-xs"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Avatar className="h-8 w-8 ring-1 ring-border/80 shrink-0 overflow-hidden rounded-full">
                                                            <AvatarImage
                                                                src={reader.avatar || undefined}
                                                                alt={reader.name}
                                                                className="object-cover h-full w-full"
                                                            />
                                                            <AvatarFallback className="text-[10px] font-bold bg-[#22396F] text-[#FCF1D0]">
                                                                {reader.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-foreground truncate">
                                                                {reader.name}
                                                            </p>
                                                            <span className="text-[9px] uppercase px-1 rounded bg-black/10 dark:bg-white/10 font-bold">
                                                                {reader.role === 'admin' ? 'Administrator' : 'Staff'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    {reader.seen_at && (
                                                        <span className="text-[10px] text-muted-foreground shrink-0 font-medium">
                                                            {formatTimeAgo(reader.seen_at)}
                                                        </span>
                                                    )}
                                                </div>
                                            ))
                                        ) : (
                                            <p className="text-xs text-center py-6 text-muted-foreground">
                                                No members have opened or read this message yet.
                                            </p>
                                        )}
                                    </div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.aside>
            </div>
        </AnimatePresence>
    );
}
