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
    Minimize2,
    Maximize2,
    Paperclip,
    AlertCircle,
    ChevronDown,
    UserPlus,
    UserMinus,
    ShieldCheck,
    Trash2,
    Pencil,
    FileText,
    Download,
    Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { formatTimeAgo } from '@/lib/utils';

interface ChatDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    initialChannelId?: number | null;
}

export function ChatDrawer({ isOpen, onClose, initialChannelId }: ChatDrawerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [channels, setChannels] = useState<ChatChannel[]>([]);
    const [selectedChannel, setSelectedChannel] = useState<ChatChannel | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loadingChannels, setLoadingChannels] = useState(false);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [inputText, setInputText] = useState('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [totalUnread, setTotalUnread] = useState(0);

    const [filterTab, setFilterTab] = useState<'all' | 'general' | 'team' | 'job'>('all');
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
        // 1. Mobile Vibration (Haptic feedback)
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
                navigator.vibrate([100, 50, 100]);
            } catch {
                // Ignore
            }
        }

        // 2. Audible Sound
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
            osc.frequency.setValueAtTime(987.77, now); // B5 tone
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        } catch {
            // Audio context restricted
        }
    }, [soundEnabled]);

    // Fetch Channels
    const fetchChannels = useCallback(async () => {
        try {
            const res = await fetch(route('chat.channels'), {
                headers: { 'Accept': 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                setChannels(data.channels || []);
                setTotalUnread(data.total_unread || 0);

                // Auto-select initial channel or default general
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
                headers: { 'Accept': 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                const newMessages: ChatMessage[] = data.messages || [];

                setMessages((prev) => {
                    const latest = newMessages[newMessages.length - 1];
                    if (latest && prevLatestMsgIdRef.current && latest.id > prevLatestMsgIdRef.current && latest.user.id !== currentUser.id) {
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

    // Initial load & Polling
    useEffect(() => {
        if (!isOpen) return;
        fetchChannels();
    }, [isOpen, fetchChannels]);

    useEffect(() => {
        if (!selectedChannel || !isOpen) return;
        fetchMessages(selectedChannel.id);

        // Real-Time Polling every 3.5 seconds when chat is open
        const interval = setInterval(() => {
            fetchMessages(selectedChannel.id, true);
            fetchChannels();
        }, 3500);

        return () => clearInterval(interval);
    }, [selectedChannel, isOpen, fetchMessages, fetchChannels]);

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

    // When drawer is opened or channel changes, auto-scroll to the bottom immediately and progressively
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

    // Scroll to bottom on new messages or channel switch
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
                    'Accept': 'application/json',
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
                    'Accept': 'application/json',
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

    const filteredChannels = channels.filter((c) => {
        if (filterTab === 'general') return c.type === 'general';
        if (filterTab === 'team') return c.type === 'team';
        if (filterTab === 'job') return c.type === 'job';
        return true;
    });

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex justify-end">
                {/* Click outside backdrop: Works on both desktop and mobile */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={onClose}
                    className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 cursor-pointer"
                    title="Click outside to close chat"
                />

                {/* Chat Panel Window */}
                <motion.aside
                    initial={{ x: '100%', opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: '100%', opacity: 0 }}
                    transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                    onAnimationComplete={() => scrollToBottom('auto')}
                    onClick={(e) => e.stopPropagation()}
                    className="relative w-full sm:w-[460px] md:w-[490px] h-full sm:h-[95vh] sm:my-auto sm:mr-4 rounded-none sm:rounded-3xl bg-card border-l sm:border border-border/80 shadow-2xl flex flex-col overflow-hidden z-50"
                >
                    {/* Header in Distinct Navy Theme */}
                    <div className="px-4 py-3.5 bg-[#1F3345] text-[#F0EDE5] border-b border-[#14222E] flex items-center justify-between shrink-0 shadow-md">
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#B54745] to-[#C78F57] text-white flex items-center justify-center shadow-md font-bold shrink-0">
                                <MessageSquare className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-black text-white tracking-tight">
                                        HS Team Chat
                                    </h3>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-[#85ABAB]/20 text-[#85ABAB] border border-[#85ABAB]/30">
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#85ABAB] animate-ping" />
                                        Live
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <p className="text-[11px] text-[#F0EDE5]/70 truncate max-w-[170px] sm:max-w-[200px]">
                                        {selectedChannel ? `#${selectedChannel.name}` : 'Company Coordination'}
                                    </p>
                                    {selectedChannel && (
                                        <button
                                            type="button"
                                            onClick={() => handleStartRename(selectedChannel)}
                                            className="text-[#85ABAB] hover:text-white p-0.5 rounded hover:bg-white/10 transition-colors shrink-0"
                                            title="Rename this chat tab"
                                        >
                                            <Pencil className="h-3 w-3" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                            {/* Rename Tab Button */}
                            {selectedChannel && (
                                <button
                                    type="button"
                                    onClick={() => handleStartRename(selectedChannel)}
                                    className="px-2 py-1 rounded-lg text-xs font-bold text-[#F0EDE5] bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1 shrink-0"
                                    title="Rename this chat tab"
                                >
                                    <Pencil className="h-3.5 w-3.5 text-[#C78F57]" />
                                    <span className="hidden sm:inline">Rename</span>
                                </button>
                            )}

                            {/* Manage Members Button */}
                            {selectedChannel && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        fetchChannelMembers();
                                        setMembersModalOpen(true);
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#F0EDE5] bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1.5"
                                    title="View & manage group members"
                                >
                                    <Users className="h-3.5 w-3.5 text-[#85ABAB]" />
                                    <span>Staff</span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={toggleSound}
                                className="p-1.5 rounded-lg text-[#F0EDE5]/80 hover:text-white hover:bg-white/10 transition-colors"
                                title={soundEnabled ? 'Mute notification sound' : 'Enable notification sound'}
                            >
                                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#B54745]" />}
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-1.5 rounded-lg text-[#F0EDE5]/80 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                    </div>

                    {/* Channel Selector Chips Bar */}
                    <div className="p-2 border-b border-border/80 bg-accent/20 flex items-center gap-1.5 overflow-x-auto shrink-0">
                        {channels.map((ch) => {
                            const isSelected = selectedChannel?.id === ch.id;
                            return (
                                <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => setSelectedChannel(ch)}
                                    className={`relative px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                                        isSelected
                                            ? 'bg-[#1F3345] text-white shadow-xs'
                                            : 'bg-background/80 text-muted-foreground hover:text-foreground border border-border/60'
                                    }`}
                                >
                                    {ch.type === 'general' && <Sparkles className={`h-3 w-3 ${isSelected ? 'text-[#C78F57]' : 'text-muted-foreground'}`} />}
                                    {ch.type === 'team' && <Users className={`h-3 w-3 ${isSelected ? 'text-[#85ABAB]' : 'text-muted-foreground'}`} />}
                                    {ch.type === 'job' && <Briefcase className={`h-3 w-3 ${isSelected ? 'text-[#B54745]' : 'text-muted-foreground'}`} />}
                                    <span className="truncate max-w-[130px]">{ch.name}</span>
                                    {ch.unread_count > 0 && (
                                        <span className="h-4 min-w-[16px] px-1 rounded-full bg-[#B54745] text-[9px] font-black text-white flex items-center justify-center">
                                            {ch.unread_count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Messages Scroll Area */}
                    <div ref={messagesContainerRef} className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-background/50">
                        {loadingMessages ? (
                            <div className="flex items-center justify-center h-48 text-muted-foreground text-xs font-medium">
                                Loading conversation...
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="text-center py-12 px-4 space-y-2">
                                <div className="h-12 w-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center text-muted-foreground">
                                    <MessageSquare className="h-6 w-6" />
                                </div>
                                <h4 className="text-sm font-bold text-foreground">No messages yet</h4>
                                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                                    Start the conversation in #{selectedChannel?.name || 'this channel'}. All team members in this group will receive instant alerts.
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
                                                        <AvatarFallback className="bg-gradient-to-tr from-[#1F3345] to-[#85ABAB] text-white text-[10px] font-bold">
                                                            {msg.user.name.charAt(0)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                )}
                                            </div>
                                        )}

                                        <div
                                            className={`max-w-[82%] sm:max-w-[78%] rounded-2xl p-3 shadow-xs space-y-1 ${
                                                isMe
                                                    ? 'bg-[#B54745] text-white rounded-br-xs'
                                                    : 'bg-card border border-border/80 text-foreground rounded-bl-xs'
                                            }`}
                                        >
                                            {!isMe && showAvatar && (
                                                <div className="flex items-center gap-1.5 mb-1">
                                                    <span className="text-[11px] font-extrabold text-[#C78F57] dark:text-[#D8A46E]">
                                                        {msg.user.name}
                                                    </span>
                                                    <span className="text-[9px] uppercase px-1 rounded bg-muted text-muted-foreground font-bold">
                                                        {msg.user.role}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Photo Attachment if present */}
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

                                            {/* File link if document / other file */}
                                            {msg.attachment_url && msg.attachment_type !== 'image' && (
                                                <div className="my-1.5">
                                                    <a
                                                        href={msg.attachment_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        download={msg.attachment_name || true}
                                                        className={`flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-semibold transition-all group ${
                                                            isMe
                                                                ? 'bg-black/25 hover:bg-black/35 text-white'
                                                                : 'bg-muted/80 hover:bg-muted border border-border/80 text-foreground'
                                                        }`}
                                                    >
                                                        <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                            isMe ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'
                                                        }`}>
                                                            <FileText className="h-4 w-4" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="truncate font-bold text-xs">{msg.attachment_name || 'Attached File'}</p>
                                                            <p className={`text-[10px] ${isMe ? 'text-white/80' : 'text-muted-foreground'} flex items-center gap-1`}>
                                                                <Download className="h-3 w-3" /> Click to download
                                                            </p>
                                                        </div>
                                                    </a>
                                                </div>
                                            )}

                                            {/* Message text */}
                                            <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                                {msg.message}
                                            </p>

                                            <div
                                                className={`text-[9px] text-right ${
                                                    isMe ? 'text-white/70' : 'text-muted-foreground'
                                                }`}
                                            >
                                                {formatTimeAgo(msg.created_at)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Attachment preview row */}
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
                                    <div className="h-10 w-10 rounded-lg bg-[#1F3345] text-[#85ABAB] flex items-center justify-center shrink-0">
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

                    {/* Composer Bottom Input */}
                    <form
                        onSubmit={handleSendMessage}
                        className="p-3 border-t border-border/80 bg-card flex items-center gap-1.5 shrink-0"
                    >
                        {/* Hidden Photo input */}
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            accept="image/*"
                            className="hidden"
                        />
                        {/* Hidden Document / File input */}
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
                            title="Upload File (PDF, DOCX, XLSX, ZIP, etc.)"
                        >
                            <Paperclip className="h-5 w-5 text-[#85ABAB]" />
                        </button>

                        {/* Attach Photo Button */}
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
                            title="Upload Photo or Image"
                        >
                            <ImageIcon className="h-5 w-5 text-[#C78F57]" />
                        </button>

                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={`Message #${selectedChannel?.name || 'team'}...`}
                            className="flex-1 h-10 px-3.5 rounded-xl border border-border/80 bg-background text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#C78F57] text-foreground"
                        />

                        <Button
                            type="submit"
                            size="icon"
                            disabled={(!inputText.trim() && !attachment) || sending}
                            className="h-10 w-10 rounded-xl bg-[#B54745] hover:bg-[#A03B39] text-white shrink-0 disabled:opacity-40"
                        >
                            <Send className="h-4 w-4" />
                        </Button>
                    </form>

                    {/* Channel Members Management Dialog */}
                    <AnimatePresence>
                        {membersModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-background/95 backdrop-blur-md z-60 p-4 flex flex-col"
                            >
                                <div className="flex items-center justify-between pb-3 border-b border-border">
                                    <div className="flex items-center gap-2">
                                        <div className="h-8 w-8 rounded-xl bg-[#1F3345] text-[#C78F57] flex items-center justify-center font-bold">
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

                                {/* Add Member Form (Admins / Channel Creators) */}
                                {canManageMembers && (
                                    <form onSubmit={handleAddMember} className="py-3 border-b border-border/80 flex items-center gap-2">
                                        <select
                                            value={selectedUserToAdd}
                                            onChange={(e) => setSelectedUserToAdd(e.target.value)}
                                            className="flex-1 h-9 px-3 rounded-xl border border-input bg-card text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[#C78F57]"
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
                                            className="h-9 px-3 rounded-xl bg-[#B54745] hover:bg-[#A03B39] text-white text-xs font-bold gap-1 shrink-0"
                                        >
                                            <UserPlus className="h-3.5 w-3.5" />
                                            <span>Add</span>
                                        </Button>
                                    </form>
                                )}

                                {/* Members List */}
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
                                                            <AvatarFallback className="bg-gradient-to-tr from-[#1F3345] to-[#85ABAB] text-white text-[10px] font-bold">
                                                                {member.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <p className="text-xs font-bold text-foreground truncate">
                                                                    {member.name} {isSelf && '(You)'}
                                                                </p>
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-black uppercase bg-[#1F3345]/10 text-[#1F3345] dark:bg-[#1F3345]/40 dark:text-[#85ABAB]">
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

                                                    {/* Remove Button */}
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
                                className="absolute inset-0 bg-background/95 backdrop-blur-md z-60 p-5 flex flex-col justify-center items-center"
                            >
                                <div className="w-full max-w-sm bg-card border border-border p-5 rounded-2xl shadow-2xl space-y-4">
                                    <div className="flex items-center justify-between border-b border-border pb-3">
                                        <div className="flex items-center gap-2">
                                            <div className="h-8 w-8 rounded-xl bg-[#1F3345] text-[#C78F57] flex items-center justify-center font-bold shrink-0">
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
                                                className="w-full h-10 px-3.5 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#C78F57]"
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
                                                className="bg-[#B54745] hover:bg-[#A03B39] text-white font-bold gap-1.5"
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
                </motion.aside>
            </div>
        </AnimatePresence>
    );
}
