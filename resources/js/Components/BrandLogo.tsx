import React from 'react';

interface BrandLogoProps {
    className?: string;
    showText?: boolean;
    size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ className = '', showText = false, size = 'md' }: BrandLogoProps) {
    const sizeClasses = {
        sm: 'h-8',
        md: 'h-10',
        lg: 'h-14',
    };

    return (
        <div className={`inline-flex items-center gap-3 ${className}`}>
            <img
                src="/images/logo.png"
                alt="HS Creations Logo"
                className={`${sizeClasses[size]} w-auto object-contain drop-shadow-sm select-none`}
            />
            {showText && (
                <div className="flex flex-col leading-none">
                    <span className="font-extrabold text-lg tracking-tight">
                        <span className="text-[#22396F] dark:text-[#FCF1D0]">HS </span>
                        <span className="text-[#010736] dark:text-[#22396F]">Creations</span>
                    </span>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mt-0.5">
                        Job Operations
                    </span>
                </div>
            )}
        </div>
    );
}

export function BrandIcon({ className = 'h-9 w-9' }: { className?: string }) {
    return (
        <div className={`relative rounded-xl overflow-hidden bg-white dark:bg-[#0D1C42] p-1 border border-[#22396F]/30 shadow-sm flex items-center justify-center shrink-0 ${className}`}>
            <img
                src="/images/logo.png"
                alt="HS Creations"
                className="h-full w-full object-contain"
            />
        </div>
    );
}
