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
          icon: <AlertCircle className="w-5 h-5 text-danger" />,
          glowBg: 'bg-danger/10 border-danger/30 text-rose-400',
          badgeVariant: 'critical' as const,
          badgeLabel: 'Critique',
          accentBorder: 'border-l-rose-500',
        };
      case 'warning':
        return {
          icon: <Zap className="w-5 h-5 text-warning" />,
          glowBg: 'bg-warning/10 border-warning/30 text-amber-400',
          badgeVariant: 'warning' as const,
          badgeLabel: 'Vigilance',
          accentBorder: 'border-l-amber-500',
        };
      case 'success':
        return {
          icon: <PiggyBank className="w-5 h-5 text-success" />,
          glowBg: 'bg-success/10 border-success/30 text-emerald-400',
          badgeVariant: 'success' as const,
          badgeLabel: 'Victoire',
          accentBorder: 'border-l-emerald-500',
        };
      case 'info':
      default:
        if (type === 'income') {
          return {
            icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
            glowBg: 'bg-success/10 border-success/20 text-emerald-400',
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
          icon: <Wallet className="w-5 h-5 text-primary-text" />,
          glowBg: 'bg-blue-500/10 border-blue-500/20 text-primary-text',
          badgeVariant: 'info' as const,
          badgeLabel: 'Bilan',
          accentBorder: 'border-l-primary',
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
          ? 'bg-card/40 border-border opacity-80'
          : 'bg-card/90 border-border shadow-sm hover:shadow-md'
      } border-l-4 ${config.accentBorder} p-4 sm:p-5 backdrop-blur-xl`}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Icône : de quoi parle la notification */}
        <div
          aria-hidden="true"
          className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border shrink-0 transition-transform duration-300 group-hover:scale-105 ${config.glowBg}`}
        >
          {icon}
        </div>

        <div className="flex-1 min-w-0">
          {/* En-tête : statut, date et actions sur une ligne ; le message garde toute la largeur */}
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <Badge variant={config.badgeVariant} size="sm">
                {config.badgeLabel}
              </Badge>
              {!read && (
                <span className="inline-block w-2 h-2 rounded-full bg-primary animate-pulse" aria-label="Non lue" />
              )}
              <span className="text-xs text-muted-foreground">{formatDateDisplay(date)}</span>
            </div>

            <div className="-mt-1.5 -mr-1.5 flex items-center shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              {!read && (
                <button
                  type="button"
                  onClick={() => onMarkAsRead(id)}
                  aria-label="Marquer comme lue"
                  title="Marquer comme lue"
                  className="inline-flex h-10 w-10 items-center justify-center text-muted-foreground hover:text-success hover:bg-success/10 rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(id)}
                  aria-label="Supprimer la notification"
                  title="Supprimer"
                  className="inline-flex h-10 w-10 items-center justify-center text-muted-foreground hover:text-danger hover:bg-danger/10 rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <p className="text-sm font-medium text-foreground leading-relaxed">{cleanMessage}</p>

          {/* Action contextuelle si disponible */}
          {actionUrl && actionLabel && (
            <div className="mt-3">
              <Link
                to={actionUrl}
                className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-primary-text transition-colors py-1 px-3 rounded-lg bg-primary/10 border border-primary/20 hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default NotificationCard;
