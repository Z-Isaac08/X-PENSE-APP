import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all duration-200 select-none',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-[#3170dd] text-white shadow-sm shadow-blue-500/20 hover:bg-blue-600',
        secondary:
          'border-neutral-200 dark:border-neutral-800 bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-800/80 dark:text-neutral-200',
        destructive:
          'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        critical:
          'border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold',
        warning:
          'border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold',
        success:
          'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold',
        info:
          'border-[#3170dd]/30 bg-[#3170dd]/10 text-[#3170dd] dark:text-blue-400 font-semibold',
        outline:
          'text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-800 bg-transparent',
        glow:
          'border-[#3170dd]/30 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 text-[#3170dd] dark:text-blue-400 shadow-sm shadow-blue-500/10',
        neutral:
          'border-neutral-200 dark:border-white/10 bg-neutral-100/90 dark:bg-white/5 text-neutral-700 dark:text-neutral-300',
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
