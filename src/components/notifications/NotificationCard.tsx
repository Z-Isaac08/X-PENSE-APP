import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  Check,
  Gauge,
  type LucideIcon,
  PiggyBank,
  Trophy,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router';
import type { NotificationCategory } from '../../stores/notificationStore';
import { Badge } from '../ui/badge';
import { formatDateDisplay } from '../../utils';

const CATEGORY_ICONS: Record<NotificationCategory, LucideIcon> = {
  pace: Gauge,
  overspend: AlertCircle,
  savings_goal: Trophy,
  savings_drop: PiggyBank,
  weekly_summary: CalendarCheck,
  high_expense: TrendingDown,
  fixed_charge_reminder: CalendarClock,
};

interface NotificationProps {
  id: string;
  message: string;
  type: 'budget' | 'expense' | 'income' | 'alert';
  severity?: 'critical' | 'warning' | 'success' | 'info';
  actionLabel?: string;
  actionUrl?: string;
  category?: NotificationCategory;
  date: string;
  read: boolean;
  onMarkAsRead: (id: string) => void;
  onDelete?: (id: string) => void;
  priority?: 'critical' | 'important' | 'normal';
}

const NotificationCard: React.FC<NotificationProps> = ({
  id,
  message,
  type,
  severity,
  actionLabel,
  actionUrl,
  category,
  date,
  read,
  onMarkAsRead,
  onDelete,
}) => {
  // Anciennes notifications : retirer les tags techniques ([Budget-80-…]) et les emoji du texte
  const cleanMessage = message
    .replace(/\[.*?\]/g, '')
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Déterminer la sévérité réelle
  const resolvedSeverity =
    severity ||
    (type === 'alert' ? 'warning' : type === 'income' ? 'success' : 'info');

  const getVisualConfig = () => {
    switch (resolvedSeverity) {
      case 'critical':
        return {
          icon: <AlertCircle className="w-5 h-5 text-rose-500" />,
          glowBg: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
          badgeVariant: 'critical' as const,
          badgeLabel: 'Critique',
          accentBorder: 'border-l-rose-500',
        };
      case 'warning':
        return {
          icon: <Zap className="w-5 h-5 text-amber-500" />,
          glowBg: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
          badgeVariant: 'warning' as const,
          badgeLabel: 'Vigilance',
          accentBorder: 'border-l-amber-500',
        };
      case 'success':
        return {
          icon: <PiggyBank className="w-5 h-5 text-emerald-500" />,
          glowBg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
          badgeVariant: 'success' as const,
          badgeLabel: 'Victoire',
          accentBorder: 'border-l-emerald-500',
        };
      case 'info':
      default:
        if (type === 'income') {
          return {
            icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
            glowBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
            badgeVariant: 'success' as const,
            badgeLabel: 'Revenu',
            accentBorder: 'border-l-emerald-400',
          };
        }
        if (type === 'expense') {
          return {
            icon: <TrendingDown className="w-5 h-5 text-orange-400" />,
            glowBg: 'bg-orange-500/10 border-orange-500/20 text-orange-400',
            badgeVariant: 'neutral' as const,
            badgeLabel: 'Dépense',
            accentBorder: 'border-l-orange-400',
          };
        }
        return {
          icon: <Wallet className="w-5 h-5 text-[#3170dd]" />,
          glowBg: 'bg-blue-500/10 border-blue-500/20 text-[#3170dd] dark:text-blue-400',
          badgeVariant: 'info' as const,
          badgeLabel: 'Bilan',
          accentBorder: 'border-l-[#3170dd]',
        };
    }
  };

  const config = getVisualConfig();

  // L'icône dit de quoi parle la notification ; la couleur dit sa gravité
  const CategoryIcon = category ? CATEGORY_ICONS[category] : undefined;
  const iconColor = (config.icon.props as { className?: string }).className ?? '';
  const icon = CategoryIcon ? <CategoryIcon className={iconColor} aria-hidden="true" /> : config.icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={`relative group rounded-2xl border transition-all duration-300 ${
        read
          ? 'bg-white/40 dark:bg-neutral-900/40 border-neutral-200/50 dark:border-white/5 opacity-80'
          : 'bg-white/90 dark:bg-neutral-900/80 border-neutral-200/80 dark:border-white/10 shadow-sm hover:shadow-md'
      } border-l-4 ${config.accentBorder} p-5 backdrop-blur-xl`}
    >
      <div className="flex items-start gap-4">
        {/* Badge d'icône Luminescent */}
        <div
          className={`p-3 rounded-2xl border shrink-0 transition-transform duration-300 group-hover:scale-105 ${config.glowBg}`}
        >
          {icon}
        </div>

        {/* Contenu principal */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <div className="flex items-center gap-2">
              <Badge variant={config.badgeVariant} size="sm">
                {config.badgeLabel}
              </Badge>
              {!read && (
                <span className="inline-block w-2 h-2 rounded-full bg-[#3170dd] animate-pulse" />
              )}
            </div>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              {formatDateDisplay(date)}
            </span>
          </div>

          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200 leading-relaxed">
            {cleanMessage}
          </p>

          {/* Action contextuelle si disponible */}
          {actionUrl && actionLabel && (
            <div className="mt-3">
              <Link
                to={actionUrl}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3170dd] hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 transition-colors py-1 px-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-800/50"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Boutons d'action : Marquer comme lu / Supprimer */}
        <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
          {!read && (
            <button
              type="button"
              onClick={() => onMarkAsRead(id)}
              className="p-1.5 text-neutral-400 hover:text-emerald-500 hover:bg-emerald-500/10 rounded-xl transition-all"
              title="Marquer comme lu"
            >
              <Check className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(id)}
              className="p-1.5 text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all"
              title="Supprimer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default NotificationCard;
