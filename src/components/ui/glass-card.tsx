import * as React from 'react';
import { cn } from '../../lib/utils';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: 'blue' | 'indigo' | 'teal' | 'cyan' | 'amber' | 'rose' | 'purple' | 'emerald' | 'none';
  interactive?: boolean;
}

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, glow = 'none', interactive = false, children, ...props }, ref) => {
    const glowStyles = {
      none: '',
      blue: 'hover:border-[#3170dd]/50 hover:shadow-blue-500/10 hover:shadow-xl',
      indigo: 'hover:border-blue-500/40 hover:shadow-blue-500/10 hover:shadow-xl',
      teal: 'hover:border-teal-500/40 hover:shadow-teal-500/10 hover:shadow-xl',
      cyan: 'hover:border-cyan-500/40 hover:shadow-cyan-500/10 hover:shadow-xl',
      amber: 'hover:border-amber-500/40 hover:shadow-amber-500/10 hover:shadow-xl',
      rose: 'hover:border-rose-500/40 hover:shadow-rose-500/10 hover:shadow-xl',
      purple: 'hover:border-purple-500/40 hover:shadow-purple-500/10 hover:shadow-xl',
      emerald: 'hover:border-emerald-500/40 hover:shadow-emerald-500/10 hover:shadow-xl',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'relative rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xl text-neutral-900 dark:text-neutral-100 shadow-sm transition-all duration-200',
          interactive && 'hover:-translate-y-0.5 hover:shadow-lg hover:border-neutral-300 dark:hover:border-white/20 cursor-pointer',
          glowStyles[glow],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
GlassCard.displayName = 'GlassCard';
