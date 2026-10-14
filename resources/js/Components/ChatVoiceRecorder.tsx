import React, { useEffect, useRef, useState } from 'react';
import { Mic, Trash2, Send, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

interface ChatVoiceRecorderProps {
    stream?: MediaStream | null;
    onSend: (audioFile: File, durationSeconds: number) => void;
    onCancel: () => void;
}

export function ChatVoiceRecorder({ stream: initialStream, onSend, onCancel }: ChatVoiceRecorderProps) {
    const [recordingTime, setRecordingTime] = useState(0);
    const [recording, setRecording] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [requestingMic, setRequestingMic] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<number | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const initializeWithStream = (activeStream: MediaStream) => {
        streamRef.current = activeStream;

        // Choose supported mime type safely across Chrome, Firefox, Safari (iOS & macOS)
        let options: MediaRecorderOptions | undefined = undefined;
        try {
            if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
                if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
                    options = { mimeType: 'audio/webm;codecs=opus' };
                } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
                    options = { mimeType: 'audio/mp4' };
                } else if (MediaRecorder.isTypeSupported('audio/webm')) {
                    options = { mimeType: 'audio/webm' };
                } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
                    options = { mimeType: 'audio/ogg' };
                } else if (MediaRecorder.isTypeSupported('audio/aac')) {
                    options = { mimeType: 'audio/aac' };
                }
            }
        } catch {
            options = undefined;
        }

        try {
            let recorder: MediaRecorder;
            try {
                recorder = options ? new MediaRecorder(activeStream, options) : new MediaRecorder(activeStream);
            } catch {
                recorder = new MediaRecorder(activeStream);
            }
            mediaRecorderRef.current = recorder;
            audioChunksRef.current = [];

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            recorder.start(250);
            setRecording(true);
            setErrorMessage(null);

            if (timerRef.current) clearInterval(timerRef.current);
            timerRef.current = window.setInterval(() => {
                setRecordingTime((t) => t + 1);
            }, 1000);
        } catch (err: any) {
            console.error('MediaRecorder error:', err);
            setErrorMessage(`Failed to start recording: ${err.message || err.name}`);
        }
    };

    const handleRequestPermissionAndStart = async () => {
        setRequestingMic(true);
        setErrorMessage(null);

        if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setErrorMessage('Audio recording is not supported in this browser. Please use Chrome, Edge, Safari, or Firefox.');
            setRequestingMic(false);
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            initializeWithStream(stream);
        } catch (err: any) {
            console.warn('Microphone permission request failed:', err);
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                setErrorMessage('Microphone access was denied. Please allow microphone permissions in your browser address bar (click the lock or settings icon).');
            } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                setErrorMessage('No microphone detected on your device. Please plug in or enable a microphone.');
            } else {
                setErrorMessage(`Could not access microphone: ${err.message || err.name}`);
            }
        } finally {
            setRequestingMic(false);
        }
    };

    useEffect(() => {
        if (initialStream) {
            initializeWithStream(initialStream);
        } else {
            // Trigger permission request on mount
            handleRequestPermissionAndStart();
        }

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
            }
        };
    }, [initialStream]);

    const stopAndSend = () => {
        const recorder = mediaRecorderRef.current;
        if (!recorder || recorder.state === 'inactive') return;

        setSubmitting(true);
        if (timerRef.current) clearInterval(timerRef.current);

        recorder.onstop = () => {
            const mime = recorder.mimeType || 'audio/webm';
            const audioBlob = new Blob(audioChunksRef.current, { type: mime });
            const ext = mime.includes('mp4') ? 'mp4' : mime.includes('ogg') ? 'ogg' : 'webm';
            const audioFile = new File([audioBlob], `voice-note-${Date.now()}.${ext}`, { type: mime });

            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
            }

            onSend(audioFile, Math.max(1, recordingTime));
        };

        recorder.stop();
    };

    const cancelRecording = () => {
        if (timerRef.current) clearInterval(timerRef.current);
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            try {
                recorder.stop();
            } catch {
                // Ignore
            }
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
        }
        onCancel();
    };

    const formatSeconds = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    if (errorMessage) {
        return (
            <div className="flex flex-col sm:flex-row items-center justify-between p-3 rounded-2xl bg-destructive/10 text-destructive border border-destructive/30 text-xs gap-2">
                <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="leading-tight">{errorMessage}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                    <button
                        type="button"
                        onClick={handleRequestPermissionAndStart}
                        disabled={requestingMic}
                        className="px-2.5 py-1 rounded-xl bg-destructive text-white hover:bg-destructive/90 text-[11px] font-bold flex items-center gap-1 transition-transform active:scale-95"
                    >
                        {requestingMic ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                        <span>Allow Microphone</span>
                    </button>
                    <button
                        type="button"
                        onClick={cancelRecording}
                        className="px-2 py-1 rounded-xl hover:bg-destructive/20 text-[11px] font-bold"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        );
    }

    if (!recording && requestingMic) {
        return (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#010736] text-[#FCF1D0] border border-[#22396F] text-xs gap-2">
                <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#FCF1D0]" />
                    <span>Requesting microphone permission from browser...</span>
                </div>
                <button
                    type="button"
                    onClick={cancelRecording}
                    className="px-2 py-1 rounded-xl hover:bg-white/10 text-[11px] font-bold text-[#FCF1D0]"
                >
                    Cancel
                </button>
            </div>
        );
    }

    return (
        <div className="flex items-center justify-between p-2 rounded-2xl bg-[#010736] text-[#FCF1D0] border border-[#22396F] gap-2 animate-in fade-in duration-200">
            {/* Live recording indicator */}
            <div className="flex items-center gap-2 px-2">
                <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
                </span>
                <span className="text-xs font-mono font-bold tracking-wider">
                    {formatSeconds(recordingTime)}
                </span>
                <span className="text-[11px] text-[#FCF1D0]/70 hidden sm:inline">
                    Recording voice note...
                </span>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={cancelRecording}
                    className="p-2 rounded-xl text-red-400 hover:bg-white/10 transition-colors"
                    title="Cancel and discard voice note"
                    disabled={submitting}
                >
                    <Trash2 className="h-4 w-4" />
                </button>

                <button
                    type="button"
                    onClick={stopAndSend}
                    disabled={submitting || recordingTime < 1}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#22396F] hover:bg-[#22396F]/80 text-[#FCF1D0] text-xs font-bold transition-transform active:scale-95 disabled:opacity-50"
                    title="Send voice note"
                >
                    {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                        <>
                            <Send className="h-3.5 w-3.5" />
                            <span>Send</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
