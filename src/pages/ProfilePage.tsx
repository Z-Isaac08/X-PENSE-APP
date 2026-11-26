import { updateEmail, updatePassword, updateProfile } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { Lock, LogOut, Mail, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "react-toastify";
import { db } from "../firebase";
import { useAuthStore } from "../stores/authStore";
import PageWrapper from "../components/layout/PageWrapper";
import { Button, GlassCard, Input } from "../components/ui";

const ProfilePage = () => {
  const { user, userProfile, logout } = useAuthStore();
  const navigate = useNavigate();

  const [name, setName] = useState(userProfile?.name || "");
  const [email, setEmail] = useState(userProfile?.email || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loadingName, setLoadingName] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);

  // Mettre à jour le nom
  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user || !userProfile) return;

    if (name.trim() === "") {
      toast.error("Le nom ne peut pas être vide.");
      return;
    }

    setLoadingName(true);
    try {
      // Mettre à jour Firebase Auth
      await updateProfile(user, { displayName: name });

      // Mettre à jour Firestore
      const userDocRef = doc(db, "users", userProfile.uid);
      await updateDoc(userDocRef, { name });

      toast.success("Nom mis à jour avec succès !");
    } catch (error: any) {
      console.error("Error updating name:", error);
      toast.error("Erreur lors de la mise à jour du nom.");
    } finally {
      setLoadingName(false);
    }
  };

  // Mettre à jour l'email
  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user || !userProfile) return;

    if (email.trim() === "" || !email.includes("@")) {
      toast.error("Email invalide.");
      return;
    }

    setLoadingEmail(true);
    try {
      // Mettre à jour Firebase Auth
      await updateEmail(user, email);

      // Mettre à jour Firestore
      const userDocRef = doc(db, "users", userProfile.uid);
      await updateDoc(userDocRef, { email });

      toast.success("Email mis à jour avec succès !");
    } catch (error: any) {
      console.error("Error updating email:", error);
      if (error.code === "auth/requires-recent-login") {
        toast.error(
          "Pour des raisons de sécurité, veuillez vous reconnecter avant de changer votre email."
        );
      } else if (error.code === "auth/email-already-in-use") {
        toast.error("Cet email est déjà utilisé.");
      } else {
        toast.error("Erreur lors de la mise à jour de l'email.");
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  // Mettre à jour le mot de passe
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) return;

    if (newPassword.length < 6) {
      toast.error(
        "Le nouveau mot de passe doit contenir au moins 6 caractères."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }

    setLoadingPassword(true);
    try {
      await updatePassword(user, newPassword);

      toast.success("Mot de passe mis à jour avec succès !");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      console.error("Error updating password:", error);
      if (error.code === "auth/requires-recent-login") {
        toast.error(
          "Pour des raisons de sécurité, veuillez vous reconnecter avant de changer votre mot de passe."
        );
      } else {
        toast.error("Erreur lors de la mise à jour du mot de passe.");
      }
    } finally {
      setLoadingPassword(false);
    }
  };

  // Déconnexion
  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Déconnexion réussie");
      navigate("/login");
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de la déconnexion");
    }
  };

  return (
    <PageWrapper
      title="Mon Profil"
      description="Gérez vos informations personnelles et vos paramètres de sécurité."
      containerClassName="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Carte Nom */}
        <GlassCard className="p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-2xl flex items-center justify-center text-[#3170dd] border border-blue-500/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-neutral-900 dark:text-white">Nom complet</h2>
              <p className="text-xs text-neutral-500">Votre identifiant affiché sur l'application.</p>
            </div>
          </div>
          <form onSubmit={handleUpdateName} className="space-y-4">
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12 text-sm"
              placeholder="Votre nom complet"
            />
            <Button
              type="submit"
              disabled={loadingName || name === userProfile?.name}
              isLoading={loadingName}
              className="font-bold"
            >
              Mettre à jour le nom
            </Button>
          </form>
        </GlassCard>

        {/* Carte Email */}
        <GlassCard className="p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-2xl flex items-center justify-center text-[#3170dd] border border-blue-500/20">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-neutral-900 dark:text-white">Adresse email</h2>
              <p className="text-xs text-neutral-500">Utilisée pour vous connecter à votre compte.</p>
            </div>
          </div>
          <form onSubmit={handleUpdateEmail} className="space-y-4">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 text-sm"
              placeholder="votre@email.com"
            />
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3.5 text-xs text-amber-600 dark:text-amber-400 font-medium">
              ⚠️ Vous devrez peut-être vous reconnecter après avoir modifié votre adresse email.
            </div>
            <Button
              type="submit"
              disabled={loadingEmail || email === userProfile?.email}
              isLoading={loadingEmail}
              className="font-bold"
            >
              Mettre à jour l'email
            </Button>
          </form>
        </GlassCard>

        {/* Carte Mot de passe */}
        <GlassCard className="p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-2xl flex items-center justify-center text-[#3170dd] border border-blue-500/20">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-neutral-900 dark:text-white">Sécurité du compte</h2>
              <p className="text-xs text-neutral-500">Mettez à jour votre mot de passe d'accès.</p>
            </div>
          </div>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-12 text-sm"
              placeholder="Nouveau mot de passe (min. 6 caractères)"
              minLength={6}
            />
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-12 text-sm"
              placeholder="Confirmer le nouveau mot de passe"
              minLength={6}
            />
            <Button
              type="submit"
              disabled={loadingPassword || !newPassword || !confirmPassword}
              isLoading={loadingPassword}
              className="font-bold"
            >
              Changer le mot de passe
            </Button>
          </form>
        </GlassCard>

        {/* Carte Déconnexion */}
        <GlassCard className="p-6 md:p-8 rounded-3xl border border-rose-500/20 bg-rose-500/5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-500 border border-rose-500/20">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-neutral-900 dark:text-white">Session</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Déconnectez-vous de votre compte sur cet appareil.
              </p>
            </div>
          </div>
          <Button
            variant="destructive"
            onClick={handleLogout}
            className="gap-2 font-bold"
          >
            <LogOut size={16} />
            <span>Se déconnecter</span>
          </Button>
        </GlassCard>
      </div>
    </PageWrapper>
  );
};

export default ProfilePage;
