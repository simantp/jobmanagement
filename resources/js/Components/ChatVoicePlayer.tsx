import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface ChatVoicePlayerProps {
    audioUrl: string;
    durationSeconds?: number | null;
    isOutgoing?: boolean;
}

export function ChatVoicePlayer({
    audioUrl,
    durationSeconds = 0,
    isOutgoing = false,
}: ChatVoicePlayerProps) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [totalDuration, setTotalDuration] = useState(durationSeconds || 0);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const onTimeUpdate = () => setCurrentTime(audio.currentTime);
        const onLoadedMetadata = () => {
            if (audio.duration && !isNaN(audio.duration) && audio.duration !== Infinity) {
                setTotalDuration(Math.round(audio.duration));
            }
        };
        const onEnded = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('ended', onEnded);

        return () => {
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            audio.removeEventListener('ended', onEnded);
        };
    }, []);

    const togglePlay = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            audio.pause();
            setIsPlaying(false);
        } else {
            audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const audio = audioRef.current;
        if (!audio) return;
        const newTime = parseFloat(e.target.value);
        audio.currentTime = newTime;
        setCurrentTime(newTime);
    };

    const formatSeconds = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    // 12 pseudo-random bar heights for voice note waveform visualization
    const waveformBars = [40, 75, 55, 90, 60, 85, 45, 100, 70, 50, 80, 65, 90, 45, 70, 55];

    return (
        <div className={`flex items-center gap-2.5 p-2 rounded-2xl min-w-[210px] max-w-xs ${
            isOutgoing
                ? 'bg-[#010736] text-[#FCF1D0]'
                : 'bg-card text-foreground border border-border'
        }`}>
            <audio ref={audioRef} src={audioUrl} preload="metadata" />

            {/* Play/Pause Button */}
            <button
                type="button"
                onClick={togglePlay}
                className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 ${
                    isOutgoing
                        ? 'bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/80'
                        : 'bg-[#22396F] text-white hover:bg-[#010736]'
                }`}
                title={isPlaying ? 'Pause voice note' : 'Play voice note'}
            >
                {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                ) : (
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
            </button>

            {/* Waveform & Scrubber */}
            <div className="flex-1 flex flex-col justify-center gap-1 min-w-0">
                <div className="flex items-center gap-0.5 h-6">
                    {waveformBars.map((height, idx) => {
                        const progress = totalDuration > 0 ? currentTime / totalDuration : 0;
                        const isPlayed = idx / waveformBars.length <= progress;
                        return (
                            <div
                                key={idx}
                                className={`flex-1 rounded-full transition-all duration-100 ${
                                    isPlayed
                                        ? isOutgoing ? 'bg-[#FCF1D0]' : 'bg-[#22396F]'
                                        : isOutgoing ? 'bg-[#22396F]' : 'bg-muted-foreground/30'
                                }`}
                                style={{ height: `${height}%` }}
                            />
                        );
                    })}
                </div>

                {/* Duration Label */}
                <div className="flex justify-between items-center text-[10px] font-mono leading-none opacity-80">
                    <span>{formatSeconds(currentTime)}</span>
                    <span>{formatSeconds(totalDuration)}</span>
                </div>
            </div>
        </div>
    );
}
