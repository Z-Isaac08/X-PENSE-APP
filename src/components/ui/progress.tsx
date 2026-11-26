import * as React from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import { cn } from '../../lib/utils';

export interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  indicatorClassName?: string;
  variant?: 'default' | 'success' | 'warning' | 'critical' | 'gradient';
}

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, variant = 'default', indicatorClassName, ...props }, ref) => {
  const percentage = Math.min(100, Math.max(0, value || 0));

  const getVariantBg = () => {
    switch (variant) {
      case 'success':
        return 'bg-emerald-500';
      case 'warning':
        return 'bg-amber-500';
      case 'critical':
        return 'bg-rose-500';
      case 'gradient':
        return 'bg-gradient-to-r from-[#3170dd] via-blue-500 to-indigo-500';
      default:
        if (percentage >= 100) return 'bg-rose-500';
        if (percentage >= 80) return 'bg-amber-500';
        return 'bg-[#3170dd]';
    }
  };

  return (
    <ProgressPrimitive.Root
      ref={ref}
      className={cn(
        'relative h-2.5 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800/80',
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          'h-full w-full flex-1 transition-all duration-500 ease-out',
          getVariantBg(),
          indicatorClassName
        )}
        style={{ transform: `translateX(-${100 - (percentage || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  );
});
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
