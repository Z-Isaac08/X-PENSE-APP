import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  ChartNoAxesCombined,
  FolderTree,
  House,
  Receipt,
  SunMoon,
  User,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import Logo from '../../assets/logo.svg';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { useThemeStore } from '../../stores/ThemeStore';

const NavBar = () => {
  const { user } = useAuthStore();
  const { toggleTheme } = useThemeStore();
  const { notifications } = useNotificationStore();
  const navigate = useNavigate();
  const location = useLocation();
  const unreadCount = notifications.filter((n: any) => !n.read).length;

  const navItems = [
    { label: 'Accueil', path: '/h', icon: House },
    { label: 'Budgets', path: '/h/budgets', icon: FolderTree },
    { label: 'Opérations', path: '/h/transactions', icon: Receipt },
    { label: 'Analytics', path: '/h/dashboard', icon: ChartNoAxesCombined },
    { label: 'Guide', path: '/h/guide', icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 dark:bg-neutral-950/80 backdrop-blur-md border-b border-neutral-200/80 dark:border-white/10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[4.5rem] flex items-center justify-between gap-4">
        {/* Logo et Titre */}
        <div
          className="flex items-center cursor-pointer gap-2.5 group"
          onClick={() => navigate(user ? '/h' : '/')}
        >
          <img
            src={Logo}
            className="h-8 transition-transform group-hover:scale-105"
            alt="Xpense Logo"
          />
          <span className="text-xl sm:text-2xl font-black tracking-tight text-neutral-900 dark:text-white">
            <span className="text-[#3170dd]">X</span>pense
          </span>
        </div>

        {/* Navigation principale (Desktop) - indicateur glissant */}
        {user && (
          <nav className="hidden md:flex items-center gap-1 bg-neutral-100/80 dark:bg-white/5 p-1 rounded-full border border-neutral-200/60 dark:border-white/5">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer z-10"
                >
                  {/* Sliding background indicator */}
                  <AnimatePresence>
                    {isActive && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full bg-white dark:bg-neutral-800 border border-neutral-200/60 dark:border-white/10 shadow-sm"
                        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                      />
                    )}
                  </AnimatePresence>
                  <span className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-[#3170dd]' : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-[#3170dd] dark:text-white' : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Actions Utilisateur */}
        {user && (
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick nav mobile icons */}
            <div className="flex md:hidden items-center gap-1">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className={`p-2 rounded-full transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#3170dd]/10 text-[#3170dd]'
                        : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                    title={item.label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                className={`p-2 sm:p-2.5 rounded-full transition-all cursor-pointer ${
                  location.pathname === '/h/notifications'
                    ? 'bg-[#3170dd]/10 text-[#3170dd]'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/80'
                }`}
                onClick={() => navigate('/h/notifications')}
                title="Notifications"
              >
                <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </button>

              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 h-4 bg-rose-500 text-white text-[10px] font-bold px-1 flex items-center justify-center rounded-full shadow-sm animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              className="p-2 sm:p-2.5 rounded-full text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition-all cursor-pointer hover:rotate-12"
              onClick={toggleTheme}
              title="Changer de thème"
            >
              <SunMoon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </button>

            {/* Profile Button */}
            <button
              className={`flex items-center gap-2 rounded-full pl-2 pr-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                location.pathname === '/h/profile'
                  ? 'bg-[#3170dd] text-white border-transparent shadow-md shadow-blue-500/25'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-100/80 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700'
              }`}
              onClick={() => navigate('/h/profile')}
              title="Mon profil"
            >
              <div className="w-6 h-6 rounded-full bg-[#3170dd]/20 text-[#3170dd] dark:text-blue-400 flex items-center justify-center font-bold text-[11px]">
                {user.displayName ? user.displayName.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5" />}
              </div>
              <span className="hidden sm:inline-block max-w-[100px] truncate">
                {user.displayName?.split(' ')[0] || 'Profil'}
              </span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default NavBar;
