import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all duration-200 select-none',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-white shadow-sm shadow-blue-500/20 hover:bg-blue-600',
        secondary:
          'border-border bg-neutral-100 text-foreground hover:bg-neutral-200 dark:bg-neutral-800/80',
        destructive:
          'border-danger/20 bg-danger/10 text-danger',
        critical:
          'border-danger/30 bg-danger/15 text-danger font-bold',
        warning:
          'border-warning/30 bg-warning/15 text-warning font-semibold',
        success:
          'border-success/30 bg-success/15 text-success font-semibold',
        info:
          'border-primary/30 bg-primary/10 text-primary-text font-semibold',
        outline:
          'text-foreground border-border bg-transparent',
        glow:
          'border-primary/30 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 text-primary-text shadow-sm shadow-blue-500/10',
        neutral:
          'border-border bg-neutral-100/90 dark:bg-white/5 text-neutral-700 dark:text-neutral-300',
      },
      size: {
        default: 'px-2.5 py-0.5 text-xs',
        sm: 'px-2 py-0.5 text-[10px]',
        lg: 'px-3 py-1 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant, size }), className)} {...props} />;
}

export { Badge, badgeVariants };
