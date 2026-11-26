import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] select-none cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-white shadow-lg shadow-blue-500/25 hover:bg-blue-600 hover:shadow-blue-500/35 hover:-translate-y-0.5 transition-transform duration-150',
        glow:
          'bg-primary text-white shadow-xl shadow-blue-500/30 hover:bg-blue-600 hover:shadow-blue-500/45 hover:scale-[1.02] transition-transform duration-150',
        destructive:
          'bg-rose-500 text-white shadow-md shadow-rose-500/20 hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-700',
        success:
          'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-700 transition-transform duration-150',
        outline:
          'border border-neutral-200/80 dark:border-neutral-800 bg-card/60 hover:bg-muted text-foreground backdrop-blur-sm',
        secondary:
          'bg-muted text-foreground hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80',
        ghost:
          'hover:bg-muted text-neutral-700 dark:text-neutral-300 hover:text-foreground',
        link: 'text-primary-text underline-offset-4 hover:underline p-0 h-auto',
        transfer:
          'bg-cyan-600 text-white shadow-lg shadow-cyan-500/25 hover:bg-cyan-700 transition-transform duration-150',
        'outline-destructive':
          'border border-danger/40 bg-danger/10 hover:bg-danger/20 text-danger backdrop-blur-sm shadow-sm',
        'outline-success':
          'border border-success/40 bg-success/10 hover:bg-success/20 text-success backdrop-blur-sm shadow-sm',
        'outline-transfer':
          'border border-savings/40 bg-savings/10 hover:bg-savings/20 text-savings backdrop-blur-sm shadow-sm',
        'outline-warning':
          'border border-warning/40 bg-warning/10 hover:bg-warning/20 text-warning backdrop-blur-sm shadow-sm',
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
        {/* Slot exige un seul enfant : avec asChild, l'élément fourni est rendu tel quel */}
        {asChild ? (
          children
        ) : (
          <>
            {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
            {children}
          </>
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
