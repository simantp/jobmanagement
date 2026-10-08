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
    Paperclip,
    ChevronRight,
    Search,
    UserPlus,
    UserMinus,
    Pencil,
    FileText,
    Download,
    Loader2,
    Palette,
    Menu,
    Plus,
    Hash,
    Building2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { formatTimeAgo } from '@/lib/utils';
import { usePanelTheme } from '@/lib/panelTheme';
import { PanelThemeModal } from '@/Components/PanelThemeModal';

interface ActiveJobItem {
    id: number;
    job_number: string;
    title: string;
    client_name: string;
    stage_name: string;
    stage_color: string;
}

interface ChatDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    initialChannelId?: number | null;
}

export function ChatDrawer({ isOpen, onClose, initialChannelId }: ChatDrawerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [channels, setChannels] = useState<ChatChannel[]>([]);
    const [activeJobs, setActiveJobs] = useState<ActiveJobItem[]>([]);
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
    const [filterTab, setFilterTab] = useState<'all' | 'general' | 'team' | 'job'>('all');
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    // Theme Customizer Modal State
    const { themeConfig } = usePanelTheme();
    const [themeModalOpen, setThemeModalOpen] = useState(false);

    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
        if (typeof window === 'undefined') return true;
        return localStorage.getItem('hs_chat_sound') !== 'false';
    });

    // Members Modal State
    const [membersModalOpen, setMembersModalOpen] = useState(false);
    const [channelMembers, setChannelMembers] = useState<User[]>([]);
    const [availableUsers, setAvailableUsers] = useState<User[]>([]);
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

    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const docInputRef = useRef<HTMLInputElement>(null);
    const prevLatestMsgIdRef = useRef<number | null>(null);

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

    // Fetch channels & active jobs
    const fetchChannels = useCallback(async () => {
        try {
            const res = await fetch(route('chat.channels'), {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                setChannels(data.channels || []);
                setActiveJobs(data.active_jobs || []);
                setTotalUnread(data.total_unread || 0);

                if (!selectedChannel && data.channels?.length > 0) {
                    const match = initialChannelId
                        ? data.channels.find((c: ChatChannel) => c.id === initialChannelId)
                        : data.channels[0];
                    setSelectedChannel(match || data.channels[0]);
                }
            }
        } catch {
            // Ignore
        }
    }, [initialChannelId, selectedChannel]);

    // Fetch Messages for Selected Channel
    const fetchMessages = useCallback(async (channelId: number, silent = false) => {
        if (!silent) setLoadingMessages(true);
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
                    return newMessages;
                });
            }
        } catch {
            // Ignore
        } finally {
            if (!silent) setLoadingMessages(false);
        }
    }, [currentUser.id, notifyNewMessage]);

    // Select or create job-specific room
    const handleSelectJobRoom = async (job: ActiveJobItem) => {
        const existing = channels.find((c) => c.job_ticket?.id === job.id);
        if (existing) {
            setSelectedChannel(existing);
            setMobileSidebarOpen(false);
            return;
        }

        try {
            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            const res = await fetch(route('chat.job-room', job.id), {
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
                    setMobileSidebarOpen(false);
                }
            }
        } catch {
            // Ignore
        }
    };

    // Initial load & Polling
    useEffect(() => {
        if (!isOpen) return;
        fetchChannels();
    }, [isOpen, fetchChannels]);

    useEffect(() => {
        if (!selectedChannel || !isOpen) return;
        fetchMessages(selectedChannel.id);

        const interval = setInterval(() => {
            fetchMessages(selectedChannel.id, true);
        }, 5000);

        return () => clearInterval(interval);
    }, [selectedChannel, isOpen, fetchMessages]);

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
    }, [isOpen, selectedChannel?.id, scrollToBottom]);

    useEffect(() => {
        if (messages.length > 0) {
            scrollToBottom('auto');
            const timer = setTimeout(() => scrollToBottom('smooth'), 50);
            return () => clearTimeout(timer);
        }
    }, [messages, scrollToBottom]);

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
                        prev.map((m) => (m.id === msgId ? { ...m, message: data.message.message, updated_at: data.message.updated_at } : m))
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

    // Send Message
    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!inputText.trim() && !attachment) || !selectedChannel || sending) return;

        setSending(true);
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        const formData = new FormData();
        if (inputText.trim()) {
            formData.append('message', inputText.trim());
        }
        if (attachment) {
            formData.append('attachment', attachment);
        }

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
                    setMessages((prev) => [...prev, data.message]);
                    prevLatestMsgIdRef.current = data.message.id;
                    setTimeout(() => scrollToBottom('smooth'), 50);
                }
                setInputText('');
                clearAttachment();
            }
        } catch {
            // Error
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

    // Filter channels & jobs
    const query = sidebarSearch.toLowerCase().trim();

    const filteredChannels = channels.filter((c) => {
        if (filterTab === 'general' && c.type !== 'general') return false;
        if (filterTab === 'team' && c.type !== 'team') return false;
        if (filterTab === 'job' && c.type !== 'job') return false;

        if (query) {
            const matchName = c.name.toLowerCase().includes(query);
            const matchDesc = c.description?.toLowerCase().includes(query);
            const matchJob = c.job_ticket?.job_number.toLowerCase().includes(query);
            return matchName || matchDesc || matchJob;
        }
        return true;
    });

    const filteredActiveJobs = activeJobs.filter((j) => {
        if (filterTab === 'general' || filterTab === 'team') return false;
        if (query) {
            const matchNum = j.job_number.toLowerCase().includes(query);
            const matchTitle = j.title?.toLowerCase().includes(query);
            const matchClient = j.client_name?.toLowerCase().includes(query);
            return matchNum || matchTitle || matchClient;
        }
        return true;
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
                    className="relative w-full sm:w-[760px] md:w-[860px] lg:w-[940px] max-w-full h-full sm:h-[94vh] sm:my-auto sm:mr-4 rounded-none sm:rounded-3xl bg-card border-l sm:border border-border/80 shadow-2xl flex flex-col md:flex-row overflow-hidden z-50"
                >
                    {/* INSIDE SIDEBAR: Channel & Job Picker */}
                    <div
                        className={`w-full md:w-72 lg:w-80 shrink-0 border-r border-border/70 flex flex-col bg-card/95 z-20 ${
                            mobileSidebarOpen ? 'flex h-full absolute inset-0 md:relative' : 'hidden md:flex'
                        }`}
                    >
                        {/* Sidebar Header */}
                        <div
                            className="p-3.5 border-b flex items-center justify-between shrink-0"
                            style={{
                                backgroundColor: themeConfig.headerBg,
                                borderColor: themeConfig.headerBorder,
                                color: themeConfig.headerText,
                            }}
                        >
                            <div className="flex items-center gap-2.5">
                                <div
                                    className="h-8 w-8 rounded-xl flex items-center justify-center font-bold shadow-xs shrink-0"
                                    style={{
                                        backgroundColor: themeConfig.accentColor,
                                        color: themeConfig.accentText,
                                    }}
                                >
                                    <MessageSquare className="h-4 w-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider" style={{ color: themeConfig.headerText }}>
                                        Conversations
                                    </h4>
                                    <span className="text-[10px]" style={{ color: themeConfig.headerSubtext }}>
                                        Main channels & Job rooms
                                    </span>
                                </div>
                            </div>

                            {/* Mobile Close Sidebar Button */}
                            <button
                                type="button"
                                onClick={() => setMobileSidebarOpen(false)}
                                className="md:hidden p-1.5 rounded-lg hover:bg-white/10"
                                style={{ color: themeConfig.headerText }}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Search Toolbar */}
                        <div className="p-3 border-b border-border/60 bg-accent/20 space-y-2 shrink-0">
                            <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={sidebarSearch}
                                    onChange={(e) => setSidebarSearch(e.target.value)}
                                    placeholder="Search chats or job #..."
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

                            {/* Category Filter Pills */}
                            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-background/60 border border-border/60 text-[10px] font-bold">
                                {(
                                    [
                                        { id: 'all', label: 'All' },
                                        { id: 'general', label: 'Main' },
                                        { id: 'team', label: 'Squads' },
                                        { id: 'job', label: 'Jobs' },
                                    ] as const
                                ).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setFilterTab(tab.id)}
                                        className={`py-1 rounded-lg transition-all ${
                                            filterTab === tab.id
                                                ? 'bg-card text-foreground font-black shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Scrollable Channels & Jobs List */}
                        <div className="flex-1 overflow-y-auto divide-y divide-border/40 p-2 space-y-1">
                            {/* Active Channels List */}
                            <div className="space-y-1">
                                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                                    <span>Chat Rooms ({filteredChannels.length})</span>
                                </div>

                                {filteredChannels.length === 0 ? (
                                    <div className="py-4 text-center text-xs text-muted-foreground">
                                        No chat channels found.
                                    </div>
                                ) : (
                                    filteredChannels.map((ch) => {
                                        const isSelected = selectedChannel?.id === ch.id;
                                        return (
                                            <button
                                                key={ch.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedChannel(ch);
                                                    setMobileSidebarOpen(false);
                                                }}
                                                className={`w-full p-2.5 rounded-xl text-left transition-all flex items-start gap-2.5 relative ${
                                                    isSelected
                                                        ? 'bg-accent/60 border-l-4 shadow-xs'
                                                        : 'hover:bg-accent/25 border-l-4 border-transparent'
                                                }`}
                                                style={isSelected ? { borderLeftColor: themeConfig.unreadAccent } : {}}
                                            >
                                                <div
                                                    className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border text-xs font-bold"
                                                    style={{
                                                        backgroundColor: isSelected ? themeConfig.accentColor : 'rgba(100, 116, 139, 0.12)',
                                                        borderColor: isSelected ? themeConfig.accentColor : 'rgba(100, 116, 139, 0.2)',
                                                        color: isSelected ? themeConfig.accentText : 'currentColor',
                                                    }}
                                                >
                                                    {ch.type === 'general' && <Sparkles className="h-4 w-4" />}
                                                    {ch.type === 'team' && <Users className="h-4 w-4" />}
                                                    {ch.type === 'job' && <Briefcase className="h-4 w-4" />}
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="text-xs font-bold text-foreground truncate">
                                                            {ch.name}
                                                        </span>
                                                        {ch.unread_count > 0 && (
                                                            <span
                                                                className="h-4 min-w-[16px] px-1 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 animate-pulse"
                                                                style={{
                                                                    backgroundColor: themeConfig.accentColor,
                                                                    color: themeConfig.accentText,
                                                                }}
                                                            >
                                                                {ch.unread_count}
                                                            </span>
                                                        )}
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
                        <div
                            className="px-4 py-3.5 border-b flex items-center justify-between shrink-0 shadow-md"
                            style={{
                                backgroundColor: themeConfig.headerBg,
                                borderColor: themeConfig.headerBorder,
                                color: themeConfig.headerText,
                            }}
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                {/* Mobile Sidebar Drawer Toggle */}
                                <button
                                    type="button"
                                    onClick={() => setMobileSidebarOpen(true)}
                                    className="md:hidden p-1.5 rounded-lg hover:bg-white/10 shrink-0 relative"
                                    style={{ color: themeConfig.headerText }}
                                    title="Choose Chat Room"
                                >
                                    <Menu className="h-5 w-5" />
                                    {totalUnread > 0 && (
                                        <span className="absolute top-0.5 right-0.5 flex h-2.5 w-2.5">
                                            <span
                                                className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                                                style={{ backgroundColor: themeConfig.accentColor }}
                                            />
                                            <span
                                                className="relative inline-flex rounded-full h-2.5 w-2.5 animate-pulse"
                                                style={{ backgroundColor: themeConfig.accentColor }}
                                            />
                                        </span>
                                    )}
                                </button>

                                <div
                                    className="h-9 w-9 rounded-xl flex items-center justify-center shadow-md font-bold shrink-0"
                                    style={{
                                        backgroundColor: themeConfig.accentColor,
                                        color: themeConfig.accentText,
                                    }}
                                >
                                    {selectedChannel?.type === 'general' && <Sparkles className="h-5 w-5" />}
                                    {selectedChannel?.type === 'team' && <Users className="h-5 w-5" />}
                                    {selectedChannel?.type === 'job' && <Briefcase className="h-5 w-5" />}
                                    {!selectedChannel && <MessageSquare className="h-5 w-5" />}
                                </div>

                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <h3 className="text-sm font-black tracking-tight truncate" style={{ color: themeConfig.headerText }}>
                                            {selectedChannel ? `#${selectedChannel.name}` : 'HS Team Chat'}
                                        </h3>
                                        {selectedChannel && (
                                            <button
                                                type="button"
                                                onClick={() => handleStartRename(selectedChannel)}
                                                className="p-1 rounded hover:bg-white/10 transition-colors shrink-0"
                                                style={{ color: themeConfig.headerSubtext }}
                                                title="Rename chat tab"
                                            >
                                                <Pencil className="h-3 w-3" />
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-[11px] truncate max-w-[200px] sm:max-w-[320px]" style={{ color: themeConfig.headerSubtext }}>
                                        {selectedChannel?.description || 'Company-wide coordination & work order discussions'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {/* Manage Members Button */}
                                {selectedChannel && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            fetchChannelMembers();
                                            setMembersModalOpen(true);
                                        }}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold hover:bg-white/10 transition-colors flex items-center gap-1.5"
                                        style={{ color: themeConfig.headerText }}
                                        title="View & manage group members"
                                    >
                                        <Users className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Staff</span>
                                    </button>
                                )}

                                {/* Theme Customizer Button */}
                                <button
                                    type="button"
                                    onClick={() => setThemeModalOpen(true)}
                                    className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                                    style={{ color: themeConfig.headerText }}
                                    title="Choose Notification Center & Chat Theme"
                                >
                                    <Palette className="h-4 w-4" />
                                </button>

                                {/* Sound Toggle */}
                                <button
                                    type="button"
                                    onClick={toggleSound}
                                    className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                                    style={{ color: themeConfig.headerText }}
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
                                    className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                                    style={{ color: themeConfig.headerText }}
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {/* Messages Scroll Area */}
                        <div ref={messagesContainerRef} className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-background/40">
                            {loadingMessages ? (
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
                                                <div className="w-7 shrink-0">
                                                    {showAvatar && (
                                                        <Avatar className="h-7 w-7 ring-1 ring-border">
                                                            <AvatarFallback
                                                                className="text-[10px] font-bold"
                                                                style={{
                                                                    backgroundColor: themeConfig.accentColor,
                                                                    color: themeConfig.accentText,
                                                                }}
                                                            >
                                                                {msg.user.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                    )}
                                                </div>
                                            )}

                                            <div
                                                className={`max-w-[82%] sm:max-w-[76%] rounded-2xl p-3 shadow-xs space-y-1 ${
                                                    isMe
                                                        ? 'rounded-br-xs'
                                                        : 'rounded-bl-xs border border-border/80'
                                                }`}
                                                style={
                                                    isMe
                                                        ? {
                                                              backgroundColor: themeConfig.bubbleMeBg,
                                                              color: themeConfig.bubbleMeText,
                                                          }
                                                        : {
                                                              backgroundColor: themeConfig.bubbleOtherBg,
                                                              color: themeConfig.bubbleOtherText,
                                                          }
                                                }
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
                                                            className="flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-semibold transition-all bg-black/20 hover:bg-black/30"
                                                        >
                                                            <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-white/20">
                                                                <FileText className="h-4 w-4" />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate font-bold text-xs">{msg.attachment_name || 'Attached File'}</p>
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
                                                                className="px-2.5 py-1 rounded-lg text-[10px] font-black shadow-xs transition-opacity disabled:opacity-50 flex items-center gap-1"
                                                                style={{
                                                                    backgroundColor: themeConfig.accentColor,
                                                                    color: themeConfig.accentText,
                                                                }}
                                                            >
                                                                {savingEditLoading && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                                                                <span>Save</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="group/msg relative">
                                                        <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                                            {msg.message}
                                                        </p>

                                                        {/* Edit action button for user's own message */}
                                                        {isMe && (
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

                                                <div className="text-[9px] text-right opacity-70 flex items-center justify-end gap-1.5">
                                                    {msg.updated_at && msg.updated_at !== msg.created_at && (
                                                        <span className="italic opacity-80">(edited)</span>
                                                    )}
                                                    <span>{formatTimeAgo(msg.created_at)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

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
                                        <div
                                            className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0"
                                            style={{
                                                backgroundColor: themeConfig.accentColor,
                                                color: themeConfig.accentText,
                                            }}
                                        >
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
                                <Paperclip className="h-5 w-5" style={{ color: themeConfig.accentColor }} />
                            </button>

                            {/* Attach Photo Button */}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
                                title="Upload Photo or Image"
                            >
                                <ImageIcon className="h-5 w-5" style={{ color: themeConfig.accentColor }} />
                            </button>

                            <input
                                type="text"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder={`Message #${selectedChannel?.name || 'team'}...`}
                                className="flex-1 h-10 px-3.5 rounded-xl border border-border/80 bg-background text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
                            />

                            <Button
                                type="submit"
                                size="icon"
                                disabled={(!inputText.trim() && !attachment) || sending}
                                className="h-10 w-10 rounded-xl shrink-0 disabled:opacity-40"
                                style={{
                                    backgroundColor: themeConfig.accentColor,
                                    color: themeConfig.accentText,
                                }}
                            >
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </div>

                    {/* Members Modal */}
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
                                        <div
                                            className="h-8 w-8 rounded-xl flex items-center justify-center font-bold"
                                            style={{
                                                backgroundColor: themeConfig.accentColor,
                                                color: themeConfig.accentText,
                                            }}
                                        >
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
                                            className="h-9 px-3 rounded-xl text-xs font-bold gap-1 shrink-0"
                                            style={{
                                                backgroundColor: themeConfig.accentColor,
                                                color: themeConfig.accentText,
                                            }}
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
                                                            <AvatarFallback
                                                                className="text-[10px] font-bold"
                                                                style={{
                                                                    backgroundColor: themeConfig.accentColor,
                                                                    color: themeConfig.accentText,
                                                                }}
                                                            >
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
                                            <div
                                                className="h-8 w-8 rounded-xl flex items-center justify-center font-bold shrink-0"
                                                style={{
                                                    backgroundColor: themeConfig.accentColor,
                                                    color: themeConfig.accentText,
                                                }}
                                            >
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
                                                className="font-bold gap-1.5"
                                                style={{
                                                    backgroundColor: themeConfig.accentColor,
                                                    color: themeConfig.accentText,
                                                }}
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

                    {/* Interactive Theme Customizer Dialog */}
                    <PanelThemeModal
                        open={themeModalOpen}
                        onOpenChange={setThemeModalOpen}
                    />
                </motion.aside>
            </div>
        </AnimatePresence>
    );
}
