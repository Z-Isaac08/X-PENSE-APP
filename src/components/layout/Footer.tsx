import Logo from '../../assets/logo.svg';

const Footer = () => {
  return (
    <footer className="w-full border-t border-neutral-200/80 dark:border-white/10 bg-white/40 dark:bg-neutral-950/40 backdrop-blur-sm py-6 text-neutral-500 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <img src={Logo} alt="Xpense" className="h-4.5 opacity-80" />
          <span className="font-bold text-neutral-700 dark:text-neutral-300">
            <span className="text-[#3170dd]">X</span>pense
          </span>
        </div>
        <p className="text-neutral-400 dark:text-neutral-500">
          © {new Date().getFullYear()} Xpense. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
