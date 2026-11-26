import { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  BellOff,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import NotificationCard from '../components/notifications/NotificationCard';
import PageWrapper from '../components/layout/PageWrapper';
import { Button, GlassCard, Tabs, TabsList, TabsTrigger } from '../components/ui';
import SEO from '../components/SEO';
import { type NotificationInterface, useNotificationStore } from '../stores/notificationStore';
import { useUserStore } from '../stores/userStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import { parseIsoDate } from '../utils';
import { formatPeriodLabel, getPeriodAt, isDateInPeriod } from '../utils/period';

const NotificationsPage = () => {
  const { user } = useUserStore();
  const {
    notifications,
    markAsRead,
    markAllAsRead,
    removeNotifications,
    clearAllNotifications,
  } = useNotificationStore();

  const [activeTab, setActiveTab] = useState<string>('all');
  // Navigation par période budgétaire (§3.2) : 0 = période en cours, -1 = précédente…
  const { fiscalMonthStart } = usePreferencesStore();
  const [periodOffset, setPeriodOffset] = useState(0);
  const selectedPeriod = useMemo(
    () => getPeriodAt(fiscalMonthStart || 1, periodOffset),
    [fiscalMonthStart, periodOffset]
  );

  const handleMarkAsRead = async (id: string) => {
    if (!user) return;
    await markAsRead(user.id, id);
  };

  const handleMarkAllAsRead = async () => {
    if (!user) return;
    await markAllAsRead(user.id);
  };

  const handleDeleteNotification = async (id: string) => {
    if (!user) return;
    await removeNotifications(user.id, id);
  };

  const handleClearAll = async () => {
    if (!user) return;
    if (confirm('Êtes-vous sûr de vouloir supprimer toutes vos notifications ?')) {
      await clearAllNotifications(user.id);
    }
  };

  const goToPreviousMonth = () => setPeriodOffset(offset => offset - 1);

  const goToNextMonth = () => setPeriodOffset(offset => offset + 1);

  // Filtrer par mois sélectionné
  const monthNotifications = useMemo(() => {
    return notifications.filter(notif => {
      const notifDate = parseIsoDate(notif.date);
      return isDateInPeriod(notifDate, selectedPeriod);
    });
  }, [notifications, selectedPeriod]);

  // Filtrer selon l'onglet actif et la catégorie
  const filteredNotifications = useMemo(() => {
    let list = [...monthNotifications];

    if (activeTab === 'unread') {
      list = list.filter(n => !n.read);
    } else if (activeTab === 'alerts') {
      list = list.filter(
        n =>
          n.category === 'pace' ||
          n.category === 'overspend' ||
          n.category === 'high_expense' ||
          n.category === 'fixed_charge_reminder' ||
          n.type === 'alert' ||
          n.severity === 'critical' ||
          n.severity === 'warning'
      );
    } else if (activeTab === 'savings') {
      list = list.filter(
        n =>
          n.category === 'savings_goal' ||
          n.category === 'savings_drop' ||
          n.type === 'income' ||
          n.severity === 'success'
      );
    } else if (activeTab === 'reports') {
      list = list.filter(
        n =>
          n.category === 'weekly_summary' ||
          n.type === 'budget' ||
          n.message.includes('Bilan') ||
          n.message.includes('Résumé')
      );
    }

    return list.sort(
      (a, b) => parseIsoDate(b.date).getTime() - parseIsoDate(a.date).getTime()
    );
  }, [monthNotifications, activeTab]);

  // Groupement temporel (Aujourd'hui, Cette semaine, Plus tôt ce mois-ci)
  const groupedNotifications = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const oneWeekAgo = today - 7 * 24 * 60 * 60 * 1000;

    const groups: {
      today: NotificationInterface[];
      thisWeek: NotificationInterface[];
      earlier: NotificationInterface[];
    } = {
      today: [],
      thisWeek: [],
      earlier: [],
    };

    filteredNotifications.forEach(notif => {
      const notifTime = parseIsoDate(notif.date).getTime();
      if (notifTime >= today) {
        groups.today.push(notif);
      } else if (notifTime >= oneWeekAgo) {
        groups.thisWeek.push(notif);
      } else {
        groups.earlier.push(notif);
      }
    });

    return groups;
  }, [filteredNotifications]);

  const monthLabel = formatPeriodLabel(selectedPeriod);
  const unreadMonthCount = monthNotifications.filter(n => !n.read).length;

  const tabItems = [
    { id: 'all', label: 'Toutes', badge: monthNotifications.length },
    { id: 'unread', label: 'Non lues', badge: unreadMonthCount },
    { id: 'alerts', label: 'Alertes Rythme' },
    { id: 'savings', label: 'Épargne' },
    { id: 'reports', label: 'Bilans' },
  ];

  return (
    <PageWrapper
      title="Centre d'Alertes"
      description="Surveillance proactive de votre rythme de dépenses et notifications intelligentes."
      action={
        <div className="flex items-center gap-2 flex-wrap">
          {unreadMonthCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="gap-2 rounded-xl"
            >
              <CheckCheck className="w-4 h-4 text-emerald-500" />
              <span>Tout marquer comme lu</span>
            </Button>
          )}
          {monthNotifications.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              className="text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 gap-2 rounded-xl"
            >
              <Trash2 className="w-4 h-4" />
              <span>Vider</span>
            </Button>
          )}
        </div>
      }
    >
      <SEO
        title="Notifications & Alertes - Xpense"
        description="Consultez vos alertes budgétaires, conseils personnalisés et bilans d'épargne en temps réel."
      />

      <div className="space-y-6">
        {/* Sélecteur de période & Filtres Tabs */}
        <GlassCard className="p-4 space-y-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Période : <span className="text-neutral-900 dark:text-white font-black">{monthLabel}</span>
            </h2>
            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-white/5 rounded-xl p-1 border border-neutral-200/60 dark:border-white/5">
              <button
                type="button"
                onClick={goToPreviousMonth}
                className="p-1.5 hover:bg-white dark:hover:bg-neutral-800 rounded-lg transition-all cursor-pointer"
                title="Période précédente"
                aria-label="Période précédente"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToNextMonth}
                className="p-1.5 hover:bg-white dark:hover:bg-neutral-800 rounded-lg transition-all cursor-pointer"
                title="Période suivante"
                aria-label="Période suivante"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="w-full justify-start overflow-x-auto">
              {tabItems.map(tab => (
                <TabsTrigger key={tab.id} value={tab.id} className="gap-2">
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-neutral-200 dark:bg-neutral-800">
                      {tab.badge}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </GlassCard>

        {/* Liste des Notifications groupées */}
        {filteredNotifications.length === 0 ? (
          <GlassCard className="p-12 text-center flex flex-col items-center justify-center space-y-3 rounded-2xl">
            <div className="p-4 rounded-full bg-[#3170dd]/10 text-[#3170dd]">
              <BellOff className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              Aucune notification pour cette sélection
            </h3>
            <p className="text-xs text-neutral-400 max-w-sm">
              Votre copilote veille sur vos finances. Vous serez notifié dès qu'une anomalie de rythme ou une opportunité sera détectée.
            </p>
          </GlassCard>
        ) : (
          <div className="space-y-6">
            {/* Section Aujourd'hui */}
            {groupedNotifications.today.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Aujourd'hui
                  </h3>
                </div>
                <AnimatePresence>
                  {groupedNotifications.today.map(notif => (
                    <NotificationCard
                      key={notif.id}
                      {...notif}
                      onMarkAsRead={handleMarkAsRead}
                      onDelete={handleDeleteNotification}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* Section Cette semaine */}
            {groupedNotifications.thisWeek.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#3170dd]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Cette semaine
                  </h3>
                </div>
                <AnimatePresence>
                  {groupedNotifications.thisWeek.map(notif => (
                    <NotificationCard
                      key={notif.id}
                      {...notif}
                      onMarkAsRead={handleMarkAsRead}
                      onDelete={handleDeleteNotification}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* Section Plus tôt ce mois-ci */}
            {groupedNotifications.earlier.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-neutral-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Plus tôt ce mois-ci
                  </h3>
                </div>
                <AnimatePresence>
                  {groupedNotifications.earlier.map(notif => (
                    <NotificationCard
                      key={notif.id}
                      {...notif}
                      onMarkAsRead={handleMarkAsRead}
                      onDelete={handleDeleteNotification}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
};

export default NotificationsPage;
