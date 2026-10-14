import React, { useState } from 'react';
import { MapPin, Navigation, ExternalLink, Copy, Check } from 'lucide-react';

interface ChatLocationPinProps {
    location: {
        lat: number;
        lng: number;
        address?: string;
        label?: string;
    };
    isOutgoing?: boolean;
}

export function ChatLocationPin({ location, isOutgoing = false }: ChatLocationPinProps) {
    const [copied, setCopied] = useState(false);

    const lat = Number(location.lat).toFixed(6);
    const lng = Number(location.lng).toFixed(6);
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

    const handleCopy = () => {
        navigator.clipboard.writeText(`${lat}, ${lng}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div
            className={`p-3 rounded-2xl border max-w-xs transition-shadow ${
                isOutgoing
                    ? 'bg-[#010736] border-[#22396F] text-[#FCF1D0]'
                    : 'bg-card border-border text-foreground'
            }`}
        >
            <div className="flex items-start gap-2.5">
                <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isOutgoing ? 'bg-[#22396F] text-[#FCF1D0]' : 'bg-[#22396F] text-white'
                    }`}
                >
                    <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate">
                        {location.label || 'Job Site Location Pin'}
                    </p>
                    <p className="text-[11px] opacity-80 line-clamp-2 mt-0.5 leading-tight">
                        {location.address || `${lat}, ${lng}`}
                    </p>
                    <p className="text-[10px] font-mono opacity-60 mt-1">
                        GPS: {lat}, {lng}
                    </p>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-current/15">
                <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 active:scale-95 ${
                        isOutgoing
                            ? 'bg-[#22396F] text-[#FCF1D0]'
                            : 'bg-[#010736] text-white'
                    }`}
                >
                    <Navigation className="h-3 w-3" />
                    <span>Navigate</span>
                    <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                </a>

                <button
                    type="button"
                    onClick={handleCopy}
                    className={`p-1.5 rounded-xl text-xs font-medium border border-current/20 hover:bg-current/10 transition-colors shrink-0`}
                    title="Copy Coordinates"
                >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
            </div>
        </div>
    );
}
