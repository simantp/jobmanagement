import React, { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, Maximize2, Minimize2, ChevronDown, Volume2, Shield, Users, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/Components/ui/button';
import { User, ChatChannel } from '@/types';

declare global {
    interface Window {
        JitsiMeetExternalAPI?: any;
    }
}

interface ChatCallModalProps {
    isOpen: boolean;
    channel: ChatChannel;
    currentUser: User;
    roomName: string;
    callType: 'audio' | 'video';
    onClose: () => void;
    onEndCall: () => void;
}

export function ChatCallModal({
    isOpen,
    channel,
    currentUser,
    roomName,
    callType,
    onClose,
    onEndCall,
}: ChatCallModalProps) {
    const [isMinimized, setIsMinimized] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [durationSeconds, setDurationSeconds] = useState(0);
    const [isConnecting, setIsConnecting] = useState(true);

    const jitsiContainerRef = useRef<HTMLDivElement>(null);
    const apiRef = useRef<any>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const observerRef = useRef<MutationObserver | null>(null);

    // Call duration timer
    useEffect(() => {
        if (!isOpen) {
            setDurationSeconds(0);
            if (timerRef.current) clearInterval(timerRef.current);
            return;
        }

        timerRef.current = setInterval(() => {
            setDurationSeconds((s) => s + 1);
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [isOpen]);

    // Format duration mm:ss or hh:mm:ss
    const formatDuration = (totalSeconds: number) => {
        const hrs = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        if (hrs > 0) {
            return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
        }
        return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    // Load Jitsi script and initialize meeting
    useEffect(() => {
        if (!isOpen || !roomName) return;

        let active = true;

        const loadJitsiScript = (): Promise<void> => {
            return new Promise((resolve, reject) => {
                if (window.JitsiMeetExternalAPI) {
                    resolve();
                    return;
                }
                const existingScript = document.getElementById('jitsi-meet-script');
                if (existingScript) {
                    existingScript.addEventListener('load', () => resolve());
                    existingScript.addEventListener('error', () => reject(new Error('Failed to load Jitsi script')));
                    return;
                }

                const script = document.createElement('script');
                script.id = 'jitsi-meet-script';
                script.src = 'https://meet.jit.si/external_api.js';
                script.async = true;
                script.onload = () => resolve();
                script.onerror = () => reject(new Error('Could not connect to Jitsi Meet video service.'));
                document.body.appendChild(script);
            });
        };

        loadJitsiScript()
            .then(() => {
                if (!active || !jitsiContainerRef.current) return;

                // Dispose any previous instance
                if (apiRef.current) {
                    try {
                        apiRef.current.dispose();
                    } catch {
                        // Ignore
                    }
                    apiRef.current = null;
                }

                const domain = 'meet.jit.si';
                const options = {
                    roomName,
                    width: '100%',
                    height: '100%',
                    parentNode: jitsiContainerRef.current,
                    userInfo: {
                        displayName: currentUser.name,
                        email: currentUser.email,
                    },
                    configOverwrite: {
                        startWithAudioMuted: false,
                        startWithVideoMuted: callType === 'audio',
                        prejoinPageEnabled: false,
                        disableDeepLinking: true,
                        enableWelcomePage: false,
                        enableClosePage: false,
                        constraints: {
                            video: {
                                facingMode: 'user',
                            },
                        },
                        toolbarButtons: [
                            'microphone',
                            'camera',
                            'closedcaptions',
                            'desktop',
                            'fullscreen',
                            'fodeviceselection',
                            'hangup',
                            'chat',
                            'raisehand',
                            'videoquality',
                            'filmstrip',
                            'tileview',
                            'select-background',
                        ],
                    },
                    interfaceConfigOverwrite: {
                        SHOW_JITSI_WATERMARK: false,
                        SHOW_WATERMARK_FOR_GUESTS: false,
                        SHOW_BRAND_WATERMARK: false,
                        BRAND_WATERMARK_LINK: '',
                        SHOW_POWERED_BY: false,
                        DEFAULT_BACKGROUND: '#010736',
                        TOOLBAR_ALWAYS_VISIBLE: true,
                    },
                };

                const api = new window.JitsiMeetExternalAPI(domain, options);
                apiRef.current = api;

                // Ensure iframe explicitly has wildcard camera & microphone permission attributes delegated
                const grantIframePermissions = () => {
                    const iframe = jitsiContainerRef.current?.querySelector('iframe');
                    if (iframe) {
                        iframe.setAttribute('allow', 'camera *; microphone *; display-capture *; autoplay *; clipboard-write *; fullscreen *');
                        iframe.setAttribute('playsinline', 'true');
                        iframe.setAttribute('webkit-playsinline', 'true');
                        iframe.setAttribute('allowfullscreen', 'true');
                    }
                };

                grantIframePermissions();

                // Observe container for Jitsi creating/updating the iframe
                if (jitsiContainerRef.current) {
                    observerRef.current = new MutationObserver(grantIframePermissions);
                    observerRef.current.observe(jitsiContainerRef.current, { childList: true, subtree: true });
                }

                api.addEventListener('videoConferenceJoined', () => {
                    if (active) setIsConnecting(false);
                });

                api.addEventListener('videoConferenceLeft', () => {
                    handleHangup();
                });

                api.addEventListener('readyToClose', () => {
                    handleHangup();
                });
            })
            .catch((err) => {
                console.warn('Jitsi load error:', err);
                setIsConnecting(false);
                alert('Unable to load video call service. Please check your internet connection.');
            });

        return () => {
            active = false;
            if (observerRef.current) {
                observerRef.current.disconnect();
                observerRef.current = null;
            }
            if (apiRef.current) {
                try {
                    apiRef.current.dispose();
                } catch {
                    // Ignore
                }
                apiRef.current = null;
            }
        };
    }, [isOpen, roomName, callType, currentUser.name, currentUser.email]);

    const handleHangup = () => {
        if (apiRef.current) {
            try {
                apiRef.current.executeCommand('hangup');
            } catch {
                // Ignore
            }
        }
        onEndCall();
        onClose();
    };

    if (!isOpen) return null;

    const channelTitle =
        channel.type === 'job' && channel.job_ticket
            ? `${channel.job_ticket.job_number} - ${channel.job_ticket.title || channel.job_ticket.client_name}`
            : channel.type === 'direct'
            ? `Call with ${channel.direct_user?.name || channel.name}`
            : `#${channel.name} Call`;

    const jitsiWebUrl = `https://meet.jit.si/${encodeURIComponent(roomName)}`;

    return (
        <AnimatePresence>
            {isMinimized ? (
                /* Minimized Floating Picture-in-Picture Bar */
                <motion.div
                    initial={{ y: 50, opacity: 0, scale: 0.95 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: 50, opacity: 0, scale: 0.95 }}
                    className="fixed bottom-5 right-5 z-[100] flex items-center gap-3 p-3 rounded-2xl shadow-2xl border"
                    style={{
                        backgroundColor: '#0D1C42',
                        borderColor: '#22396F',
                        color: '#FCF1D0',
                    }}
                >
                    <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-[#22396F] text-[#FCF1D0]">
                            {callType === 'video' ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 pr-1">
                            <p className="text-xs font-bold truncate max-w-[150px] text-white">
                                {channelTitle}
                            </p>
                            <p className="text-[10px] text-white/70 flex items-center gap-1.5 font-mono">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                <span>{formatDuration(durationSeconds)}</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 border-l border-white/10 pl-2">
                        <Button
                            size="sm"
                            type="button"
                            onClick={() => setIsMinimized(false)}
                            className="h-8 px-2.5 text-xs font-bold rounded-xl bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0]"
                            title="Expand Call View"
                        >
                            <Maximize2 className="h-3.5 w-3.5 mr-1" />
                            Expand
                        </Button>
                        <Button
                            size="sm"
                            type="button"
                            onClick={handleHangup}
                            className="h-8 w-8 p-0 rounded-xl bg-rose-600 hover:bg-rose-700 text-white shrink-0"
                            title="Leave Call"
                        >
                            <PhoneOff className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </motion.div>
            ) : (
                /* Fullscreen / Modal Window */
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
                    <motion.div
                        initial={{ scale: 0.96, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.96, opacity: 0 }}
                        className={`w-full flex flex-col rounded-2xl overflow-hidden shadow-2xl border transition-all ${
                            isFullscreen
                                ? 'fixed inset-0 rounded-none border-none'
                                : 'max-w-5xl h-[88vh] max-h-[820px]'
                        }`}
                        style={{
                            backgroundColor: '#010736',
                            borderColor: '#22396F',
                        }}
                    >
                        {/* Header Bar */}
                        <div
                            className="px-4 py-3 flex items-center justify-between border-b shrink-0"
                            style={{
                                backgroundColor: '#0D1C42',
                                borderColor: '#22396F',
                                color: '#FCF1D0',
                            }}
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 bg-[#22396F] text-[#FCF1D0]">
                                    {callType === 'video' ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-bold truncate text-white">
                                        {channelTitle}
                                    </h3>
                                    <div className="flex items-center gap-2 text-[11px] text-white/70">
                                        <span className="flex items-center gap-1 font-mono font-semibold text-emerald-400">
                                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            {formatDuration(durationSeconds)}
                                        </span>
                                        <span>•</span>
                                        <span className="capitalize">{callType} Call</span>
                                    </div>
                                </div>
                            </div>

                            {/* Window Controls */}
                            <div className="flex items-center gap-1.5 shrink-0">
                                <a
                                    href={jitsiWebUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors inline-flex items-center gap-1 text-xs"
                                    title="Open directly in browser (recommended for iOS iPhone if camera is blocked in PWA)"
                                >
                                    <ExternalLink className="h-4 w-4" />
                                    <span className="hidden md:inline">Open in Browser</span>
                                </a>

                                <button
                                    type="button"
                                    onClick={() => setIsMinimized(true)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                                    title="Minimize to floating window (Browse job ticket while talking)"
                                >
                                    <Minimize2 className="h-4 w-4" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setIsFullscreen(!isFullscreen)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors hidden sm:inline-flex"
                                    title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                                >
                                    <Maximize2 className="h-4 w-4" />
                                </button>

                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={handleHangup}
                                    className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 ml-1"
                                >
                                    <PhoneOff className="h-3.5 w-3.5" />
                                    <span>Leave Call</span>
                                </Button>
                            </div>
                        </div>

                        {/* Video / Call Container */}
                        <div className="flex-1 relative bg-black overflow-hidden flex items-center justify-center">
                            {isConnecting && (
                                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#010736] text-[#FCF1D0] p-4">
                                    <div className="h-12 w-12 rounded-2xl bg-[#22396F] flex items-center justify-center animate-pulse">
                                        {callType === 'video' ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
                                    </div>
                                    <div className="text-center max-w-sm">
                                        <p className="font-bold text-sm">Connecting to secure call room...</p>
                                        <p className="text-xs text-white/60 mt-1">
                                            Allow camera and microphone access if prompted by your browser.
                                        </p>
                                        <a
                                            href={jitsiWebUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 mt-3 text-xs text-[#FCF1D0] underline hover:text-white"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            Having trouble? Open directly in Safari / Chrome
                                        </a>
                                    </div>
                                </div>
                            )}

                            <div ref={jitsiContainerRef} className="w-full h-full" />
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
