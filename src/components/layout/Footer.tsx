import Logo from '../../assets/logo.svg';

const Footer = () => {
  return (
    <footer className="w-full border-t border-border bg-white/40 dark:bg-neutral-950/40 backdrop-blur-sm py-6 text-muted-foreground transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <img src={Logo} alt="Xpense" className="h-4.5 opacity-80" />
          <span className="font-bold text-neutral-700 dark:text-neutral-300">
            <span className="text-primary-text">X</span>pense
          </span>
        </div>
        <p className="text-muted-foreground">
          © {new Date().getFullYear()} Xpense. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
