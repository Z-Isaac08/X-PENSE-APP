import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface PageWrapperProps {
  children: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  containerClassName?: string;
  withGlow?: boolean;
}

export const PageWrapper: React.FC<PageWrapperProps> = ({
  children,
  title,
  description,
  action,
  className,
  containerClassName,
  withGlow = true,
}) => {
  return (
    <div
      className={cn(
        'relative min-h-[calc(100vh-5rem)] overflow-hidden px-4 sm:px-6 md:px-10 py-6 md:py-8 text-neutral-900 dark:text-neutral-100 transition-colors duration-300',
        className
      )}
    >
      {/* Ambient soft glows (subtle & premium) */}
      {withGlow && (
        <>
          <div className="absolute top-0 left-1/4 w-[450px] h-[450px] bg-blue-500/5 dark:bg-blue-600/10 rounded-full blur-[140px] pointer-events-none -z-10" />
          <div className="absolute top-1/3 right-10 w-[350px] h-[350px] bg-indigo-500/5 dark:bg-indigo-600/5 rounded-full blur-[130px] pointer-events-none -z-10" />
        </>
      )}

      <div className={cn('max-w-6xl mx-auto space-y-6 md:space-y-8', containerClassName)}>
        {(title || action) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-neutral-200/60 dark:border-white/5"
          >
            <div>
              {typeof title === 'string' ? (
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-neutral-900 dark:text-white">
                  {title}
                </h1>
              ) : (
                title
              )}
              {description && (
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  {description}
                </p>
              )}
            </div>
            {action && <div className="flex items-center gap-2.5 flex-wrap">{action}</div>}
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
};

export default PageWrapper;
