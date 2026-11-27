import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.tsx";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

// PWA : une nouvelle version déployée remplace l'ancienne et recharge la page d'elle-même,
// au lieu de rester servie depuis le cache jusqu'à la visite suivante.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => registration.update().catch(() => {});
    setInterval(check, 30 * 60 * 1000); // vérification toutes les 30 minutes
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check(); // et au retour sur l'app
    });
  },
});

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <StrictMode>
      <App />
    </StrictMode>
  </BrowserRouter>
);
