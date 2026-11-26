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
      blue: 'hover:border-primary/50 hover:shadow-blue-500/10 hover:shadow-xl',
      indigo: 'hover:border-blue-500/40 hover:shadow-blue-500/10 hover:shadow-xl',
      teal: 'hover:border-teal-500/40 hover:shadow-teal-500/10 hover:shadow-xl',
      cyan: 'hover:border-savings/40 hover:shadow-cyan-500/10 hover:shadow-xl',
      amber: 'hover:border-warning/40 hover:shadow-amber-500/10 hover:shadow-xl',
      rose: 'hover:border-danger/40 hover:shadow-rose-500/10 hover:shadow-xl',
      purple: 'hover:border-purple-500/40 hover:shadow-purple-500/10 hover:shadow-xl',
      emerald: 'hover:border-success/40 hover:shadow-emerald-500/10 hover:shadow-xl',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'glass relative rounded-2xl text-foreground shadow-sm transition-all duration-200',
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
