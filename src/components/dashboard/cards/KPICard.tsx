// KPICard.tsx
import { Info, TrendingDown, TrendingUp } from 'lucide-react';
import React from 'react';

interface KPICardProps {
  value: string | number;
  label: string;
  icon: React.ReactNode;
  change?: number;
  showTrend?: boolean;
  description?: string;
}

export const KPICard: React.FC<KPICardProps> = ({
  value,
  label,
  icon,
  change,
  showTrend = false,
  description,
}) => {
  const getTrendColor = (change: number) => {
    if (change > 0) return 'text-green-500';
    if (change < 0) return 'text-red-500';
    return 'text-gray-500';
  };

  const getTrendIcon = (change: number) => {
    if (change > 0) return <TrendingUp size={16} />;
    if (change < 0) return <TrendingDown size={16} />;
    return null;
  };

  return (
    <div className="relative flex items-center gap-4 rounded-2xl bg-white/80 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-white/10 p-5 shadow-sm hover:shadow-md hover:border-neutral-300 dark:hover:border-white/20 transition-all backdrop-blur-xl">
      <div className="p-3 rounded-xl bg-blue-500/10 text-[#3170dd] border border-blue-500/20 shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white truncate">
            {value}
          </p>
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">{label}</p>
          {description && (
            <div className="group relative">
              <Info
                size={13}
                className="text-neutral-400 cursor-help hover:text-[#3170dd] transition-colors"
              />
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2.5 bg-neutral-900 dark:bg-neutral-800 text-white text-xs rounded-xl shadow-xl border border-white/10 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10 pointer-events-none">
                {description}
              </div>
            </div>
          )}
        </div>

        {showTrend && change !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-bold mt-1.5 ${getTrendColor(change)}`}>
            {getTrendIcon(change)}
            <span>
              {change > 0 ? '+' : ''}
              {change}% vs mois dernier
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
