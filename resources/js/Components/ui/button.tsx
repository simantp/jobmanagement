import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
    'inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
    {
        variants: {
            variant: {
                default:
                    'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow-md hover:shadow-primary/25',
                destructive:
                    'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 hover:shadow-md hover:shadow-destructive/25',
                outline:
                    'border border-border bg-card hover:bg-accent hover:text-accent-foreground shadow-sm',
                secondary:
                    'bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-sm',
                ghost: 'hover:bg-accent hover:text-accent-foreground',
                link: 'text-primary underline-offset-4 hover:underline',
                glow: 'bg-gradient-to-r from-[#B54745] via-[#C78F57] to-[#85ABAB] text-white shadow-lg shadow-[#B54745]/25 hover:shadow-[#B54745]/40 hover:scale-[1.02]',
                crimson: 'bg-[#B54745] text-white shadow-sm hover:bg-[#A03B39] hover:shadow-md hover:shadow-red-950/30',
                gold: 'bg-[#C78F57] text-[#1F3345] font-bold shadow-sm hover:bg-[#B57E47] hover:text-white hover:shadow-md',
                navy: 'bg-[#1F3345] text-[#F0EDE5] font-bold shadow-sm hover:bg-[#2A435B] hover:shadow-md',
                seagreen: 'bg-[#85ABAB] text-[#1F3345] font-bold shadow-sm hover:bg-[#739A9A] hover:text-white hover:shadow-md',
            },
            size: {
                default: 'h-10 px-4 py-2',
                sm: 'h-8 rounded-lg px-3 text-xs',
                lg: 'h-11 rounded-xl px-8 text-base font-semibold',
                icon: 'h-10 w-10',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    }
);

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
        VariantProps<typeof buttonVariants> {
    asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Comp = asChild ? Slot : 'button';
        return (
            <Comp
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
            />
        );
    }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
