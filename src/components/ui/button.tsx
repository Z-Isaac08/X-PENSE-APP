import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3170dd]/60 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] select-none cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#3170dd] text-white shadow-lg shadow-blue-500/25 hover:bg-blue-600 hover:shadow-blue-500/35 hover:-translate-y-0.5 transition-transform duration-150',
        glow:
          'bg-[#3170dd] text-white shadow-xl shadow-blue-500/30 hover:bg-blue-600 hover:shadow-blue-500/45 hover:scale-[1.02] transition-transform duration-150',
        destructive:
          'bg-rose-500 text-white shadow-md shadow-rose-500/20 hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-700',
        success:
          'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-700 transition-transform duration-150',
        outline:
          'border border-neutral-200/80 dark:border-neutral-800 bg-white/60 dark:bg-neutral-900/60 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 backdrop-blur-sm',
        secondary:
          'bg-neutral-100 text-neutral-800 hover:bg-neutral-200/80 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700/80',
        ghost:
          'hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white',
        link: 'text-[#3170dd] underline-offset-4 hover:underline dark:text-blue-400 p-0 h-auto',
        transfer:
          'bg-cyan-600 text-white shadow-lg shadow-cyan-500/25 hover:bg-cyan-700 transition-transform duration-150',
        'outline-destructive':
          'border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 backdrop-blur-sm shadow-sm',
        'outline-success':
          'border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 backdrop-blur-sm shadow-sm',
        'outline-transfer':
          'border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 backdrop-blur-sm shadow-sm',
        'outline-warning':
          'border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 backdrop-blur-sm shadow-sm',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-12 rounded-xl px-6 text-base font-bold',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, isLoading = false, disabled, children, ...props },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
        {children}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
