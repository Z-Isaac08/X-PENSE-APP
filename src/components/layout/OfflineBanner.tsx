import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Bandeau affiché tant que l'appareil est hors ligne : l'app reste consultable, mais les
 * écritures sont refusées (voir onlineOnly dans firebase.ts) au lieu de rester bloquées.
 * Placé au-dessus de la barre d'onglets mobile, en bas de l'écran sur ordinateur.
 */
export const OfflineBanner = () => {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="contents">
      {offline && (
        <div className="fixed inset-x-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-warning/30 bg-card px-4 py-3 text-sm text-foreground shadow-lg lg:bottom-6">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            <span className="font-semibold">Hors connexion.</span> Vous pouvez consulter vos
            données ; les ajouts et modifications seront possibles au retour du réseau.
          </p>
        </div>
      )}
    </div>
  );
};
