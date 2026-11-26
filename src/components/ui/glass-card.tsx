import * as React from 'react';
import { cn } from '../../lib/utils';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: 'blue' | 'indigo' | 'teal' | 'cyan' | 'amber' | 'rose' | 'purple' | 'emerald' | 'none';
  interactive?: boolean;
}

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, glow = 'none', interactive = false, children, onClick, onKeyDown, role, tabIndex, ...props }, ref) => {
    // Une carte cliquable doit aussi fonctionner au clavier (WCAG 2.1.1)
    const clickable = interactive && !!onClick;
    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (!clickable || event.defaultPrevented || event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || (event.key === ' ' && (role ?? 'button') === 'button')) {
        event.preventDefault();
        onClick?.(event as unknown as React.MouseEvent<HTMLDivElement>);
      }
    };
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
          clickable && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          glowStyles[glow],
          className
        )}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        role={role ?? (clickable ? 'button' : undefined)}
        tabIndex={tabIndex ?? (clickable ? 0 : undefined)}
        {...props}
      >
        {children}
      </div>
    );
  }
);
GlassCard.displayName = 'GlassCard';
