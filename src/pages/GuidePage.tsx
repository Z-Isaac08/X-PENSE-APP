import {
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  FolderTree,
  Lightbulb,
  PiggyBank,
  Rocket,
  ShieldAlert,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import PageWrapper from '../components/layout/PageWrapper';
import SEO from '../components/SEO';
import { GlassCard } from '../components/ui/glass-card';

/* ─────────────────────────────────────────────
   Composant accordéon réutilisable
───────────────────────────────────────────── */
const Accordion = ({
  icon: Icon,
  iconColor,
  iconBg,
  title,
  subtitle,
  children,
  defaultOpen = false,
  id,
}: {
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  id?: string;
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      id={id}
      className="rounded-2xl border border-neutral-200/80 dark:border-white/8 overflow-hidden bg-white/60 dark:bg-neutral-900/60 backdrop-blur-sm shadow-sm scroll-mt-24"
    >
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-4 p-5 text-left transition-colors hover:bg-neutral-50/80 dark:hover:bg-white/3 cursor-pointer"
      >
        <span className={`p-2.5 rounded-xl ${iconBg} ${iconColor} shrink-0`}>
          <Icon className="w-5 h-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-neutral-900 dark:text-white text-sm md:text-base">{title}</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
            {subtitle}
          </p>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0 transition-transform" />
        ) : (
          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0 transition-transform" />
        )}
      </button>

      {open && (
        <div className="border-t border-neutral-200/60 dark:border-white/5 px-5 pb-5 pt-4 space-y-3 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
          {children}
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Bloc info coloré inline
───────────────────────────────────────────── */
const InfoBox = ({
  color,
  children,
}: {
  color: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo';
  children: React.ReactNode;
}) => {
  const cls = {
    blue: 'bg-blue-50/70 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/40 text-blue-900 dark:text-blue-200',
    emerald:
      'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-900 dark:text-emerald-200',
    amber:
      'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40 text-amber-900 dark:text-amber-200',
    rose: 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40 text-rose-900 dark:text-rose-200',
    indigo:
      'bg-indigo-50/70 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/40 text-indigo-900 dark:text-indigo-200',
  }[color];
  return <div className={`p-3.5 rounded-xl border text-xs leading-relaxed ${cls}`}>{children}</div>;
};

/* ─────────────────────────────────────────────
   Page principale
───────────────────────────────────────────── */
const GuidePage = () => {
  return (
    <PageWrapper>
      <SEO
        title="Guide – Xpense"
        description="Comprenez le fonctionnement complet de Xpense V2 : Reste à Vivre, catégories, transferts et migration depuis l'ancienne version."
      />

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
            <BookOpen className="w-5 h-5" />
          </span>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-neutral-900 dark:text-white">
            Guide <span className="text-[#3170dd]">Xpense</span>
          </h1>
        </div>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-xl mt-1 ml-[52px]">
          La bible de votre application de gestion financière. Lisez ceci une fois et tout devient
          limpide.
        </p>
      </div>

      {/* Hero intro card */}
      <GlassCard glow="blue" className="p-6 mb-8 rounded-2xl space-y-3">
        <div className="flex items-center gap-2 text-[#3170dd] font-bold text-sm">
          <Sparkles className="w-4 h-4" />
          <span>La philosophie Xpense</span>
        </div>
        <p className="text-neutral-700 dark:text-neutral-200 text-sm md:text-base leading-relaxed">
          Xpense repose sur un principe simple :{' '}
          <strong>les dépenses réelles diminuent votre Reste à Vivre</strong>. Les catégories
          regroupent ces dépenses; un plafond capped est un repère de suivi, pas une réserve
          d'argent. Seule l'épargne reçoit des transferts depuis le pot commun.
        </p>
      </GlassCard>

      {/* Sections */}
      <div className="space-y-4">
        {/* 0. Nouveautés V2 / Migration — point d'atterrissage du modal de déploiement */}
        <Accordion
          id="nouveautes-v2"
          icon={Rocket}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBg="bg-indigo-500/10 border border-indigo-500/20"
          title="Nouveau en V2 — ce qui change pour vous"
          subtitle="Pourquoi votre Reste à Vivre a l'air différent aujourd'hui, et ce qu'il est devenu"
          defaultOpen
        >
          <p>
            Xpense V2 introduit un <strong>moteur financier entièrement repensé</strong>. Si vous
            utilisiez déjà l'application, votre historique de dépenses et revenus reste
            intégralement consultable (rapports, export, tendances) — mais il{' '}
            <strong>ne participe plus directement au nouveau calcul</strong>. Le nouveau Reste à
            Vivre démarre à partir d'aujourd'hui, sur des bases saines.
          </p>

          <p className="font-semibold text-neutral-800 dark:text-neutral-200">
            Ce qui a changé concrètement :
          </p>
          <ul className="list-disc list-inside space-y-1 text-xs">
            <li>
              Le Reste à Vivre ne se remet plus à zéro chaque mois — c'est un solde continu (voir la
              section "Le Reste à Vivre" ci-dessous).
            </li>
            <li>
              Les charges fixes (loyer, abonnements) sont maintenant distinctes de vos catégories de
              dépenses classiques.
            </li>
            <li>
              Les plafonds capped ne réservent pas d'argent : seule une dépense réelle diminue le
              Reste à Vivre. Les transferts sont réservés à l'épargne.
            </li>
          </ul>

          <p className="font-semibold text-neutral-800 dark:text-neutral-200 pt-1">
            Pourquoi un court passage obligé à l'ouverture :
          </p>
          <p>
            Pour que votre tout premier Reste à Vivre soit juste, on vous demande deux choses que
            l'ancienne version ne connaissait pas : votre{' '}
            <strong>solde réellement disponible aujourd'hui</strong>, et — si vous aviez déjà de
            l'argent de côté dans une épargne — de confirmer qu'on le range dans la bonne enveloppe
            plutôt que de le compter deux fois.
          </p>

          <div className="font-mono text-xs bg-neutral-100/80 dark:bg-neutral-800/60 p-3 rounded-xl border border-neutral-200/60 dark:border-white/5 space-y-1.5">
            <p className="font-sans font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Exemple concret
            </p>
            <p>
              Vous avez 80 000 FCFA en main aujourd'hui, dont 50 000 déjà mis de côté pour un
              ordinateur.
            </p>
            <p className="text-rose-500">
              Sans migration : Reste à Vivre affiché 80 000 + Épargne 50 000 = 130 000 vus, alors
              que vous n'avez que 80 000 au total.
            </p>
            <p className="text-emerald-600 dark:text-emerald-400">
              Avec la migration : on transfère les 50 000 vers l'enveloppe "Ordinateur" → Reste à
              Vivre = 30 000, Épargne Ordinateur = 50 000. Total = 80 000. Rien n'est compté deux
              fois.
            </p>
          </div>

          <InfoBox color="indigo">
            Cette étape ne prend qu'une minute et ne vous sera demandée{' '}
            <strong>qu'une seule fois</strong>. Elle n'efface aucune donnée — elle donne juste un
            point de départ fiable au nouveau moteur.
          </InfoBox>
        </Accordion>

        {/* 1. Reste à Vivre */}
        <Accordion
          icon={CircleDollarSign}
          iconColor="text-[#3170dd]"
          iconBg="bg-blue-500/10 border border-blue-500/20"
          title="Le Reste à Vivre — votre pot commun"
          subtitle="Un grand livre continu, pas un compteur qui repart à zéro chaque mois"
        >
          <p>
            Le <strong>Reste à Vivre</strong> est la colonne vertébrale de Xpense. Contrairement à
            beaucoup d'apps de budget, il ne repart <strong>pas à zéro</strong> à chaque nouvelle
            période — c'est un solde continu depuis votre premier jour d'utilisation (ou depuis
            votre migration, voir ci-dessus), calculé ainsi :
          </p>
          <div className="font-mono text-xs bg-neutral-100/80 dark:bg-neutral-800/60 p-3 rounded-xl border border-neutral-200/60 dark:border-white/5 space-y-1">
            <p>
              <span className="text-neutral-600 dark:text-neutral-300 font-bold">
                Solde de départ
              </span>{' '}
              (renseigné une seule fois, à l'inscription ou à la migration)
            </p>
            <p>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">+ Revenus</span>{' '}
              (salaires, primes, dons, etc.)
            </p>
            <p>
              <span className="text-rose-500 font-bold">− Charges fixes</span> (loyer, abonnements —
              déduites en une fois à chaque échéance)
            </p>
            <p>
              <span className="text-rose-500 font-bold">− Dépenses</span> (libres, Suivi Libre ou
              Plafonné)
            </p>
            <p>
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                − Versements épargne
              </span>{' '}
              (seuls les transferts vers une cagnotte déplacent de l'argent)
            </p>
            <p>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                + Retraits d'épargne
              </span>{' '}
              (récupération vers le pot commun)
            </p>
          </div>
          <InfoBox color="blue">
            La <strong>période</strong> affichée en haut de l'Accueil (ex : "Du 5 septembre au 4
            octobre") n'est qu'une <strong>fenêtre de lecture</strong> pour calculer votre rythme et
            votre budget quotidien — ce n'est pas une frontière comptable. Rien n'est remis à zéro
            quand une nouvelle période démarre.
          </InfoBox>
          <p>
            Le widget en haut de l'Accueil montre votre Reste à Vivre en temps réel, ainsi que votre
            budget quotidien projeté selon le nombre de jours restants dans la période courante.
          </p>
        </Accordion>

        {/* 2. Charges Fixes */}
        <Accordion
          icon={CalendarClock}
          iconColor="text-rose-500"
          iconBg="bg-rose-500/10 border border-rose-500/20"
          title="Les Charges Fixes — vos dépenses incompressibles"
          subtitle="Loyer, abonnements : déduites en bloc, pas suivies comme un budget classique"
        >
          <p>
            Une charge fixe (loyer, forfait mobile, abonnement) n'est pas une dépense "plafonnable"
            comme une catégorie classique — vous ne la payez pas à 30%, 60%, 80% : elle est due{' '}
            <strong>en entier</strong>, à une date connue.
          </p>
          <p>
            C'est pourquoi elle est déduite <strong>en une seule fois</strong> de votre Reste à
            Vivre dès son échéance, qu'elle ait été effectivement payée ou non au moment du calcul —
            pas suivie avec des paliers de consommation comme un Budget Plafonné.
          </p>
          <InfoBox color="rose">
            Xpense vous envoie un rappel <strong>3 jours avant l'échéance</strong> de chaque charge
            fixe, pour vous laisser le temps de vous organiser.
          </InfoBox>
        </Accordion>

        {/* 3. Les catégories */}
        <Accordion
          icon={FolderTree}
          iconColor="text-[#3170dd]"
          iconBg="bg-blue-500/10 border border-blue-500/20"
          title="Les catégories — suivi, plafonds et épargne"
          subtitle="Plafonné, Épargne, Suivi libre — chaque type a son rôle"
        >
          <p>
            Il existe <strong>3 types de catégories</strong>, chacune avec un comportement distinct
            :
          </p>

          {/* Capped */}
          <div className="p-4 rounded-xl bg-blue-50/40 dark:bg-blue-950/10 border border-blue-200/60 dark:border-blue-800/30 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#3170dd] text-xs">
              <Tag className="w-3.5 h-3.5" />
              Budget Plafonné
            </div>
            <p className="text-xs">
              Définissez une limite par période (ex : Alimentation 300 €). Chaque dépense réelle
              dans cette catégorie diminue votre Reste à Vivre et s'ajoute au suivi du plafond.
              Modifier le plafond ne déplace aucun argent.
            </p>
            <InfoBox color="blue">
              Le plafond est un <strong>repère indicatif</strong>, pas un solde disponible. Le
              dépasser déclenche une alerte, mais ne bloque pas la dépense et ne crée aucun
              transfert automatique.
            </InfoBox>
          </div>

          {/* Savings */}
          <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-200/60 dark:border-emerald-800/30 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400 text-xs">
              <PiggyBank className="w-3.5 h-3.5" />
              Objectif d'Épargne
            </div>
            <p className="text-xs">
              Définissez une cible (ex : Vacances 1 200 €). Alimentez la cagnotte via des
              transferts. Le solde net = fonds versés − retraits.
            </p>
            <InfoBox color="emerald">
              Pour <strong>remplir une épargne</strong>, vous devez obligatoirement effectuer un{' '}
              <strong>Transfert</strong> depuis votre Reste à Vivre. Un retrait peut soit redevenir
              disponible dans le pot commun, soit être dépensé immédiatement dans une autre
              catégorie — dans ce dernier cas, l'effet global sur votre Reste à Vivre est nul,
              puisque cet argent en était déjà sorti au moment du dépôt initial.
            </InfoBox>
          </div>

          {/* Tracking */}
          <div className="p-4 rounded-xl bg-neutral-50/80 dark:bg-neutral-800/30 border border-neutral-200/60 dark:border-white/8 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-neutral-600 dark:text-neutral-400 text-xs">
              <Wallet className="w-3.5 h-3.5" />
              Suivi Libre
            </div>
            <p className="text-xs">
              Pas de plafond, pas d'enveloppe. Parfait pour surveiller une catégorie de dépenses
              sans contrainte (ex : Loisirs, Restaurants) — chaque dépense y touche directement
              votre Reste à Vivre, comme une dépense libre, simplement regroupée pour l'observation.
              Une catégorie Suivi Libre ne peut ni recevoir ni émettre de Transfert, puisqu'elle ne
              retient jamais d'argent.
            </p>
          </div>
        </Accordion>

        {/* 4. Transferts */}
        <Accordion
          icon={ArrowLeftRight}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBg="bg-amber-500/10 border border-amber-500/20"
          title="Les Transferts — gérer l'épargne"
          subtitle="Verser dans une cagnotte, retirer vers le pot, ou déplacer entre cagnottes"
        >
          <p>
            Un <strong>transfert</strong> déplace de l'argent entre votre pot commun et une cagnotte
            d'épargne, ou entre deux cagnottes. Il ne crée pas de dépense. Les plafonds et les
            catégories de suivi ne peuvent pas recevoir de transfert.
          </p>

          <div className="space-y-2">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-200/40 dark:border-emerald-800/20">
              <ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-emerald-700 dark:text-emerald-300">
                  Pot → Épargne (Verser)
                </p>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Alimente une cagnotte d'épargne et diminue votre Reste à Vivre du montant versé.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50/40 dark:bg-amber-950/10 border border-amber-200/40 dark:border-amber-800/20">
              <ArrowUpRight className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0 rotate-180" />
              <div className="text-xs">
                <p className="font-bold text-amber-700 dark:text-amber-300">
                  Épargne → Pot (Retirer)
                </p>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Rapatrie des fonds d'une cagnotte vers le pot et augmente votre Reste à Vivre.
                  Vous ne pouvez pas retirer plus que le solde net disponible de l'épargne.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/10 border border-indigo-200/40 dark:border-indigo-800/20">
              <ArrowLeftRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-indigo-700 dark:text-indigo-300">
                  Enveloppe → Enveloppe (Déplacer)
                </p>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Déplace des fonds entre deux cagnottes d'épargne sans impacter le pot commun.
                </p>
              </div>
            </div>
          </div>

          <InfoBox color="amber">
            Tous les transferts sont <strong>tracés dans l'historique</strong> des transactions de
            chaque catégorie concernée. Rien n'est perdu, tout est visible.
          </InfoBox>
        </Accordion>

        {/* 5. Dépassement */}
        <Accordion
          icon={ShieldAlert}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBg="bg-amber-500/10 border border-amber-500/20"
          title="Dépassement de plafond — un signal, pas un blocage"
          subtitle="La dépense reste enregistrée et diminue le Reste à Vivre"
        >
          <p>
            Un plafond capped n'est pas un solde. Lorsque les dépenses d'une catégorie dépassent sa
            limite de période, Xpense vous envoie une alerte de dépassement.
          </p>
          <InfoBox color="amber">
            La dépense n'est ni bloquée ni convertie en transfert : elle est enregistrée et déduite
            du Reste à Vivre. Vous pouvez ensuite modifier le plafond si votre repère doit évoluer.
          </InfoBox>
        </Accordion>

        {/* 6. Revenus */}
        <Accordion
          icon={CircleDollarSign}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBg="bg-emerald-500/10 border border-emerald-500/20"
          title="Les Revenus — alimenter le pot"
          subtitle="Salaires, primes, dons... ajoutés au fil de l'eau, jamais déclarés à l'avance"
        >
          <p>
            Chaque revenu ajouté vient <strong>alimenter votre Reste à Vivre</strong> global, dès
            son enregistrement. Il n'y a pas de déclaration de "revenus récurrents" à configurer à
            l'avance : vous ajoutez chaque revenu au moment où vous le percevez réellement, comme
            une dépense.
          </p>
          <InfoBox color="emerald">
            Un revenu n'est <strong>jamais lié à une catégorie</strong> : il rejoint le pot commun.
            Le plafond d'une catégorie se modifie séparément et n'a aucun effet sur le Reste à
            Vivre.
          </InfoBox>
        </Accordion>

        {/* 7. Bonnes pratiques */}
        <Accordion
          icon={Lightbulb}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBg="bg-indigo-500/10 border border-indigo-500/20"
          title="Bonnes pratiques — tirer le meilleur de Xpense"
          subtitle="Conseils pour une gestion optimale"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="text-lg shrink-0">1️⃣</span>
              <div>
                <p className="font-bold text-neutral-900 dark:text-white text-xs">
                  Commencez en Suivi Libre, passez en Plafonné ensuite
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Le premier mois, observez sans plafond. Une fois vos habitudes réelles connues,
                  transformez les catégories où vous voulez vraiment vous freiner en Budget
                  Plafonné, avec un montant basé sur vos vrais chiffres plutôt que deviné.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-lg shrink-0">2️⃣</span>
              <div>
                <p className="font-bold text-neutral-900 dark:text-white text-xs">
                  Transférez vers l'épargne dès réception du salaire
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  "Payez-vous en premier" — allouez votre épargne avant de dépenser le reste.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-lg shrink-0">3️⃣</span>
              <div>
                <p className="font-bold text-neutral-900 dark:text-white text-xs">
                  Enregistrez vos charges fixes dès l'inscription
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Loyer, abonnements — plus tôt elles sont déclarées, plus votre Reste à Vivre est
                  fiable dès le premier jour.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-lg shrink-0">4️⃣</span>
              <div>
                <p className="font-bold text-neutral-900 dark:text-white text-xs">
                  Consultez les Analytics régulièrement
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  La page Analytics vous donne une vision historique pour identifier vos tendances
                  de dépenses et ajuster vos plafonds.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-lg shrink-0">5️⃣</span>
              <div>
                <p className="font-bold text-neutral-900 dark:text-white text-xs">
                  Acceptez les dépassements avec lucidité
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Un dépassement de catégorie n'est pas une catastrophe — c'est une information.
                  Utilisez-le pour réévaluer vos plafonds le mois suivant.
                </p>
              </div>
            </div>
          </div>
        </Accordion>
      </div>

      {/* Footer note */}
      <div className="mt-8 flex items-start gap-3 p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/30">
        <Sparkles className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
        <p className="text-xs text-indigo-800 dark:text-indigo-300 leading-relaxed">
          <strong>Xpense évolue en continu.</strong> Ce guide sera mis à jour à chaque nouvelle
          fonctionnalité. En cas de doute sur un comportement de l'application, cette page est votre
          première référence.
        </p>
      </div>
    </PageWrapper>
  );
};

export default GuidePage;
