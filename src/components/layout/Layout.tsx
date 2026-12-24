import { useEffect, useState } from 'react';
import { AppLoader } from '../ui/AppLoader';
import { useLocation } from 'react-router';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { useTransferStore } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { OnboardingGate } from '../onboarding/OnboardingGate';
import Footer from './Footer';
import NavBar from './NavBar';
import { OfflineBanner } from './OfflineBanner';

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { user } = useUserStore();
  const { getAllBudgets } = useBudgetStore();
  const { getAllExpenses } = useExpenseStore();
  const { getAllIncomes } = useIncomeStore();
  const { AllNotifications } = useNotificationStore();
  const { getAllTransfers } = useTransferStore();
  const { getAllFixedCharges } = useFixedChargeStore();
  const location = useLocation();

  const noLayoutRoutes = ['/', '/login', '/register', '/forgot-password'];
  const isNoLayout = noLayoutRoutes.includes(location.pathname);

  const [loading, setLoading] = useState(user !== null && !isNoLayout);

  useEffect(() => {
    const loadData = async () => {
      if (!user) {
        setLoading(false); // important : sinon la page reste bloquée
        return;
      }

      setLoading(true);
      try {
        // Tout ce que le Reste à Vivre lit doit être chargé (transferts et charges fixes inclus)
        await Promise.all([
          getAllBudgets(user.id),
          getAllExpenses(user.id),
          getAllIncomes(user.id),
          getAllTransfers(user.id),
          getAllFixedCharges(user.id),
          AllNotifications(user.id),
        ]);
      } catch (err) {
        console.error('Erreur de chargement global :', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [
    AllNotifications,
    getAllBudgets,
    getAllExpenses,
    getAllFixedCharges,
    getAllIncomes,
    getAllTransfers,
    user,
  ]);

  if (loading) return <AppLoader />;

  return (
    <section className="flex flex-col min-h-screen">
      {!isNoLayout && (
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
        >
          Aller au contenu
        </a>
      )}
      {!isNoLayout && <NavBar />}
      {!isNoLayout && <OfflineBanner />}
      <main id="contenu" tabIndex={-1} className="flex-grow h-full focus:outline-none">
        {children}
      </main>
      {!isNoLayout && <OnboardingGate />}
      {!isNoLayout && <Footer />}
      {/* Réserve la place de la barre d'onglets mobile */}
      {!isNoLayout && <div aria-hidden="true" className="h-[calc(3.5rem+env(safe-area-inset-bottom))] lg:hidden" />}
    </section>
  );
};

export default Layout;
