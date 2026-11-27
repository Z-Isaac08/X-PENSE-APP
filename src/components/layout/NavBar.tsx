import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  FolderTree,
  House,
  LogOut,
  Receipt,
  Settings,
  SunMoon,
  User,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'react-toastify';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import Logo from '../../assets/logo.svg';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { useThemeStore } from '../../stores/ThemeStore';

const NavBar = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch {
      toast.error('Déconnexion impossible. Réessayez.');
    }
  };
  const { toggleTheme } = useThemeStore();
  const { notifications } = useNotificationStore();
  const location = useLocation();
  const isAccountPage = location.pathname === '/h/profile' || location.pathname === '/h/settings';
  const unreadCount = notifications.filter((n: any) => !n.read).length;

  const navItems = [
    { label: 'Accueil', path: '/h', icon: House },
    { label: 'Budgets', path: '/h/budgets', icon: FolderTree },
    { label: 'Opérations', path: '/h/transactions', icon: Receipt },
    { label: 'Analyses', path: '/h/dashboard', icon: ChartNoAxesCombined },
    { label: 'Guide', path: '/h/guide', icon: BookOpen },
  ];

  return (
    <>
    <header className="sticky top-0 z-50 w-full bg-white/80 dark:bg-neutral-950/80 backdrop-blur-md border-b border-border transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[4.5rem] flex items-center justify-between gap-4">
        {/* Logo et Titre */}
        <Link
          to={user ? '/h' : '/'}
          className="flex items-center gap-2.5 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src={Logo}
            className="h-8 transition-transform group-hover:scale-105"
            alt="Xpense Logo"
          />
          <span className="text-lg sm:text-2xl font-black tracking-tight text-foreground">
            <span className="text-primary-text">X</span>pense
          </span>
        </Link>

        {/* Navigation principale (Desktop) - indicateur glissant */}
        {user && (
          <nav className="hidden md:flex items-center gap-1 bg-muted p-1 rounded-full border border-border">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* Sliding background indicator */}
                  <AnimatePresence>
                    {isActive && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full bg-white dark:bg-neutral-800 border border-border shadow-sm"
                        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                      />
                    )}
                  </AnimatePresence>
                  <span aria-hidden="true" className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-primary-text' : 'text-muted-foreground hover:text-foreground'}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-primary-text dark:text-white' : 'text-muted-foreground hover:text-foreground'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Actions Utilisateur */}
        {user && (
          <div className="flex items-center gap-1 sm:gap-3">
            {/* Notifications */}
            <div className="relative">
              <Link
                to="/h/notifications"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : 'Notifications'}
                aria-current={location.pathname === '/h/notifications' ? 'page' : undefined}
                className={`inline-flex items-center justify-center w-11 h-11 sm:w-auto sm:h-auto sm:p-2.5 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  location.pathname === '/h/notifications'
                    ? 'bg-primary/10 text-primary-text'
                    : 'text-muted-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800/80'
                }`}
                title="Notifications"
              >
                <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" aria-hidden="true" />
              </Link>

              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute top-0.5 right-0.5 min-w-4 h-4 bg-rose-500 text-white text-[10px] font-bold px-1 flex items-center justify-center rounded-full shadow-sm animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              className="inline-flex items-center justify-center w-11 h-11 sm:w-auto sm:h-auto sm:p-2.5 rounded-full text-muted-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition-all cursor-pointer hover:rotate-12"
              onClick={toggleTheme}
              title="Changer de thème"
              aria-label="Changer de thème"
            >
              <SunMoon className="w-4 h-4 sm:w-4.5 sm:h-4.5" aria-hidden="true" />
            </button>

            {/* Menu du compte : profil, paramètres, déconnexion */}
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Menu du compte"
                className={`flex items-center gap-2 rounded-full p-1.5 sm:pl-2 sm:pr-2.5 text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isAccountPage
                    ? 'bg-primary text-primary-foreground border-transparent shadow-md shadow-blue-500/25'
                    : 'border-border bg-muted text-foreground hover:border-neutral-300 dark:hover:border-neutral-700'
                }`}
              >
                <span aria-hidden="true" className="w-8 h-8 sm:w-6 sm:h-6 rounded-full bg-primary/20 text-primary-text flex items-center justify-center font-bold text-[11px]">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5" />}
                </span>
                <span className="hidden sm:inline-block max-w-[100px] truncate">
                  {user.displayName?.split(' ')[0] || 'Compte'}
                </span>
                <ChevronDown className="hidden sm:block w-3.5 h-3.5 opacity-70" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {user.email && (
                  <DropdownMenuLabel className="truncate max-w-56">{user.email}</DropdownMenuLabel>
                )}
                <DropdownMenuItem asChild>
                  <Link to="/h/profile" aria-current={location.pathname === '/h/profile' ? 'page' : undefined}>
                    <User className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                    Profil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/h/settings" aria-current={location.pathname === '/h/settings' ? 'page' : undefined}>
                    <Settings className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                    Paramètres
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout} className="text-danger">
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Se déconnecter
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </header>

    {/* Navigation mobile : barre d'onglets en bas d'écran, à portée de pouce */}
    {user && (
      <nav
        aria-label="Navigation principale"
        className="glass md:hidden fixed inset-x-0 bottom-0 z-20 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                    isActive ? 'text-primary-text' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    )}
    </>
  );
};

export default NavBar;
