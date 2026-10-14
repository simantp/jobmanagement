import React from 'react';
import { Mic, Video, Settings, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/Components/ui/button';

interface MediaPermissionModalProps {
    isOpen: boolean;
    type: 'microphone' | 'camera' | 'both';
    forAction: 'voice_note' | 'audio_call' | 'video_call';
    isBlocked?: boolean;
    onClose: () => void;
    onRetry: () => void;
}

export function MediaPermissionModal({
    isOpen,
    type,
    forAction,
    isBlocked = false,
    onClose,
    onRetry,
}: MediaPermissionModalProps) {
    if (!isOpen) return null;

    const isVideo = type === 'video' || type === 'both';
    const actionLabel =
        forAction === 'voice_note'
            ? 'record voice notes'
            : forAction === 'audio_call'
            ? 'connect your audio call'
            : 'connect your video call';

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
            <div
                className="w-full max-w-md rounded-2xl border border-[#22396F]/50 bg-[#010736] text-[#FCF1D0] shadow-2xl overflow-hidden"
                style={{ backgroundColor: '#010736' }}
            >
                {/* Header Bar */}
                <div className="p-5 border-b border-[#22396F]/40 flex items-center justify-between bg-[#0D1C42]">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-[#22396F] flex items-center justify-center text-[#FCF1D0] shadow-sm">
                            {isVideo ? <Video className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-[#FCF1D0]">
                                {isVideo ? 'Camera & Microphone Access' : 'Microphone Access Required'}
                            </h3>
                            <p className="text-[11px] text-[#FCF1D0]/70">
                                Needed to {actionLabel}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[#FCF1D0]/60 hover:text-[#FCF1D0] hover:bg-[#22396F]/40 transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-5 space-y-4 text-xs leading-relaxed">
                    <p className="text-[#FCF1D0]/90">
                        HS Creations requires permission to use your {isVideo ? 'camera and microphone' : 'microphone'} to {actionLabel}.
                    </p>

                    {/* Step-by-Step Device Settings Guide */}
                    <div className="p-4 rounded-xl border border-[#22396F] bg-[#0D1C42]/80 space-y-3">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-[#FCF1D0] uppercase tracking-wider">
                            <Settings className="h-3.5 w-3.5 text-[#FCF1D0]" />
                            <span>How to Enable Device Permissions</span>
                        </div>
                        <div className="space-y-3 text-[11px] text-[#FCF1D0]/80">
                            <div>
                                <p className="font-bold text-[#FCF1D0] mb-1">🤖 On Android (Chrome / Installed App):</p>
                                <ol className="list-decimal list-inside space-y-1 pl-1">
                                    <li>Open phone <strong className="text-[#FCF1D0]">Settings</strong> &gt; <strong className="text-[#FCF1D0]">Apps</strong> &gt; <strong className="text-[#FCF1D0]">Chrome</strong>.</li>
                                    <li>Tap <strong className="text-[#FCF1D0]">Permissions</strong> &gt; <strong className="text-[#FCF1D0]">{isVideo ? 'Camera & Microphone' : 'Microphone'}</strong>.</li>
                                    <li>Select <strong className="text-[#FCF1D0]">"Allow while using app"</strong>.</li>
                                </ol>
                            </div>
                            <div className="pt-2 border-t border-[#22396F]/50">
                                <p className="font-bold text-[#FCF1D0] mb-1">🍎 On iOS iPhone (Safari / Home Screen App):</p>
                                <ol className="list-decimal list-inside space-y-1 pl-1">
                                    <li>Open iPhone <strong className="text-[#FCF1D0]">Settings</strong> &gt; <strong className="text-[#FCF1D0]">Safari</strong>.</li>
                                    <li>Scroll to <strong className="text-[#FCF1D0]">Camera</strong> and <strong className="text-[#FCF1D0]">Microphone</strong> &gt; set to <strong className="text-[#FCF1D0]">Allow</strong>.</li>
                                    <li>Or tap the <strong>"aA" / lock icon</strong> in the address bar &gt; <strong className="text-[#FCF1D0]">Website Settings</strong> &gt; set to <strong className="text-[#FCF1D0]">Allow</strong>.</li>
                                </ol>
                            </div>
                        </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#22396F]/20 border border-[#22396F]/40 flex items-start gap-2.5 text-[11px] text-[#FCF1D0]/80">
                        <CheckCircle2 className="h-4 w-4 text-[#FCF1D0] shrink-0 mt-0.5" />
                        <span>
                            Your media is encrypted and streamed only to authorized assigned team members on the job channel.
                        </span>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="p-4 border-t border-[#22396F]/40 bg-[#0D1C42] flex items-center justify-end gap-2.5">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onClose}
                        className="text-xs text-[#FCF1D0]/70 hover:text-[#FCF1D0] hover:bg-[#22396F]/30"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={onRetry}
                        className="bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0] font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 border border-[#FCF1D0]/20 shadow-md"
                    >
                        <Settings className="h-3.5 w-3.5" />
                        <span>Allow Permission &amp; Try Again</span>
                    </Button>
                </div>
            </div>
        </div>
    );
}
