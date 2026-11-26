/**
 * Écran de chargement unique de l'app (authentification, page, données).
 * Toujours le même rendu au même endroit : les étapes s'enchaînent sans clignoter.
 */
export const AppLoader = ({ inline = false }: { inline?: boolean }) => (
  <div
    role="status"
    aria-live="polite"
    className={`flex flex-col items-center justify-center gap-4 ${inline ? 'min-h-[60vh]' : 'min-h-screen bg-background'}`}
  >
    <div
      aria-hidden="true"
      className="h-10 w-10 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary"
    />
    <p className="text-sm text-muted-foreground">Chargement…</p>
  </div>
);
