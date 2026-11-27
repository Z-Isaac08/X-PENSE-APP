import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Lock,
  PiggyBank,
  Receipt,
  Repeat,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';
import Logo from '../assets/logo.svg';
import SEO from '../components/SEO';
import { Badge, Button, GlassCard } from '../components/ui';
import { cn } from '../lib/utils';

// Rythme d'apparition commun à toutes les sections (réduit par MotionConfig si l'utilisateur le demande)
const reveal = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.5, ease: 'easeOut' },
} as const;

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Xpense',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  inLanguage: 'fr',
  description:
    'Application de budget personnel : Reste à Vivre réel, budget par jour, charges fixes, plafonds, épargne et alertes.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
};

const steps = [
  {
    icon: Receipt,
    title: 'Déclarez vos charges fixes',
    text: 'Loyer, forfait, abonnements : elles sont déduites d’avance, votre Reste à Vivre est juste dès le premier jour.',
  },
  {
    icon: Wallet,
    title: 'Ajoutez vos revenus',
    text: 'Le jour où vous les recevez. Rien n’est à prévoir à l’avance, rien ne repart à zéro en fin de mois.',
  },
  {
    icon: CalendarClock,
    title: 'Dépensez au rythme du jour',
    text: 'Xpense divise ce qui reste par les jours restants de votre période et vous dit combien dépenser aujourd’hui.',
  },
];

const categoryTypes = [
  {
    icon: Layers,
    title: 'Suivi',
    text: 'Pour observer une dépense sans la limiter. Idéal le premier mois, pour connaître vos habitudes.',
    tone: 'text-muted-foreground',
  },
  {
    icon: Wallet,
    title: 'Plafond',
    text: 'Un repère pour les postes qui dérapent. Alerte à 80 %, à 90 %, puis au dépassement.',
    tone: 'text-warning',
  },
  {
    icon: PiggyBank,
    title: 'Épargne',
    text: 'De l’argent réellement mis de côté, sorti du Reste à Vivre, avec un objectif et sa progression.',
    tone: 'text-savings',
  },
];

const features = [
  {
    icon: BellRing,
    title: 'Alertes de rythme',
    text: 'Vous êtes prévenu si vous dépensez plus vite que la période ne le permet, une seule fois par seuil.',
  },
  {
    icon: Repeat,
    title: 'Transferts entre enveloppes',
    text: 'Déplacez de l’argent vers votre épargne ou entre catégories, sans fausser vos comptes.',
  },
  {
    icon: Bot,
    title: 'Assistant',
    text: 'Demandez « Puis-je m’offrir ce dîner ? » : il simule l’impact sur votre budget avant que vous dépensiez.',
  },
  {
    icon: FileText,
    title: 'Rapport PDF',
    text: 'Le relevé d’une période, du solde de départ au Reste à Vivre, opération par opération.',
  },
];

const trustPoints = [
  {
    icon: Lock,
    title: 'Vos données restent les vôtres',
    text: 'Chaque compte n’accède qu’à ses propres données. Aucune connexion bancaire n’est demandée.',
  },
  {
    icon: Download,
    title: 'Export à tout moment',
    text: 'Toutes vos données en JSON, ou vos opérations en CSV, lisibles dans Excel.',
  },
  {
    icon: CheckCircle2,
    title: 'Suppression complète',
    text: 'Supprimer votre compte efface toutes vos données, définitivement.',
  },
];

/** Aperçu statique de l'écran d'accueil, avec des montants d'exemple. */
const AppPreview = () => (
  <GlassCard className="rounded-3xl p-5 md:p-7 shadow-xl text-left">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3 text-xs font-semibold text-muted-foreground">
      <span className="flex items-center gap-2">
        <CalendarClock className="size-4 text-primary-text" aria-hidden="true" />
        Jour 9/30 · 21 jours restants
      </span>
      <Badge variant="success" className="gap-1.5">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        Rythme serein
      </Badge>
    </div>

    <div className="mt-6 grid gap-6 sm:grid-cols-5 sm:items-end">
      <div className="sm:col-span-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Reste à Vivre
        </p>
        <p className="mt-1 text-4xl md:text-5xl font-black tracking-tight tabular-nums">842 FCFA</p>
        <p className="mt-1 text-xs text-muted-foreground">Charges fixes et épargne déjà déduites</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:col-span-2">
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Par jour</p>
          <p className="text-xl font-bold text-primary-text tabular-nums">40 FCFA</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Par semaine</p>
          <p className="text-xl font-bold tabular-nums">280 FCFA</p>
        </div>
      </div>
    </div>

    <ul className="mt-6 space-y-3 border-t border-border pt-5">
      {[
        { name: 'Courses', meta: '180 / 250 FCFA', value: 72, bar: 'bg-primary' },
        { name: 'Sorties', meta: '92 / 100 FCFA', value: 92, bar: 'bg-warning' },
        { name: 'Vacances', meta: '600 / 1 000 FCFA épargnés', value: 60, bar: 'bg-savings' },
      ].map(row => (
        <li key={row.name} className="space-y-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <span className="font-semibold truncate">{row.name}</span>
            <span className="text-muted-foreground tabular-nums shrink-0">{row.meta}</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={cn('h-full rounded-full', row.bar)}
              style={{ width: `${row.value}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  </GlassCard>
);

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <SEO
        title="Xpense - Sachez chaque jour combien vous pouvez dépenser"
        description="Xpense calcule votre Reste à Vivre réel et votre budget du jour : charges fixes déduites, plafonds, épargne et alertes avant le dépassement. Gratuit."
      />
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>

      <header className="fixed inset-x-0 top-0 z-20 glass border-x-0 border-t-0">
        <nav
          aria-label="Principale"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
        >
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src={Logo} alt="" className="h-7" />
            <span className="text-xl font-black tracking-tight">
              <span className="text-primary-text">X</span>pense
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="h-11">
              <Link to="/login">Connexion</Link>
            </Button>
            <Button asChild className="h-11">
              <Link to="/register">Créer un compte</Link>
            </Button>
          </div>
        </nav>
      </header>

      <div>
        {/* Héro */}
        <section className="relative px-4 sm:px-6 pt-32 pb-20 lg:pt-40 lg:pb-28">
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-24 -z-10 size-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="text-center lg:text-left"
            >
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight text-balance">
                Sachez chaque jour combien vous pouvez{' '}
                <span className="text-primary-text">dépenser</span>.
              </h1>
              <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto lg:mx-0 text-pretty">
                Xpense calcule votre Reste à Vivre réel, charges fixes et épargne déduites, puis le
                transforme en budget du jour. Vous êtes alerté avant de dépasser, pas après.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                <Button asChild size="lg">
                  <Link to="/register">
                    Commencer gratuitement
                    <ArrowRight className="size-5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#fonctionnement">Voir comment ça marche</a>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Gratuit, sans connexion bancaire.
              </p>
            </motion.div>

            <motion.figure
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
              className="w-full max-w-xl mx-auto"
            >
              <AppPreview />
              <figcaption className="mt-3 text-center text-xs text-muted-foreground">
                Écran d’accueil, montants d’exemple
              </figcaption>
            </motion.figure>
          </div>
        </section>

        {/* Fonctionnement */}
        <section
          id="fonctionnement"
          aria-labelledby="fonctionnement-titre"
          className="scroll-mt-20 border-y border-border bg-card px-4 sm:px-6 py-20"
        >
          <div className="mx-auto max-w-6xl">
            <motion.div {...reveal} className="max-w-2xl">
              <h2
                id="fonctionnement-titre"
                className="text-3xl lg:text-4xl font-black tracking-tight"
              >
                Trois gestes pour démarrer
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Votre argent ne repart jamais de zéro : revenus et dépenses s’accumulent en continu.
                La période sert seulement à calculer votre budget par jour.
              </p>
            </motion.div>

            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {steps.map((step, index) => (
                <motion.li
                  key={step.title}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: index * 0.08 }}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                      {index + 1}
                    </span>
                    <step.icon className="size-5 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{step.text}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* Types de catégories */}
        <section aria-labelledby="categories-titre" className="px-4 sm:px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <motion.div {...reveal} className="max-w-2xl">
              <h2 id="categories-titre" className="text-3xl lg:text-4xl font-black tracking-tight">
                Chaque dépense à sa place
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Toute dépense baisse le Reste à Vivre. Le type de catégorie décide seulement de ce
                que Xpense surveille pour vous.
              </p>
            </motion.div>

            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {categoryTypes.map(type => (
                <motion.div key={type.title} {...reveal}>
                  <GlassCard className="h-full p-6">
                    <type.icon className={cn('size-6', type.tone)} aria-hidden="true" />
                    <h3 className="mt-4 text-lg font-bold">{type.title}</h3>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                      {type.text}
                    </p>
                  </GlassCard>
                </motion.div>
              ))}
            </div>

            <ul className="mt-12 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(feature => (
                <motion.li key={feature.title} {...reveal}>
                  <feature.icon className="size-5 text-primary-text" aria-hidden="true" />
                  <h3 className="mt-3 font-bold">{feature.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    {feature.text}
                  </p>
                </motion.li>
              ))}
            </ul>
          </div>
        </section>

        {/* Données */}
        <section
          aria-labelledby="donnees-titre"
          className="border-y border-border bg-card px-4 sm:px-6 py-20"
        >
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-3">
            <motion.div {...reveal}>
              <h2 id="donnees-titre" className="text-3xl font-black tracking-tight">
                Vos comptes, sous votre contrôle
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Vous saisissez vos opérations vous-même : Xpense ne lit jamais votre compte
                bancaire.
              </p>
            </motion.div>
            <ul className="grid gap-8 sm:grid-cols-3 lg:col-span-2">
              {trustPoints.map(point => (
                <motion.li key={point.title} {...reveal}>
                  <point.icon className="size-5 text-success" aria-hidden="true" />
                  <h3 className="mt-3 font-bold">{point.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    {point.text}
                  </p>
                </motion.li>
              ))}
            </ul>
          </div>
        </section>

        {/* Appel final */}
        <section aria-labelledby="cta-titre" className="px-4 sm:px-6 py-24">
          <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
            <h2
              id="cta-titre"
              className="text-3xl lg:text-5xl font-black tracking-tight text-balance"
            >
              Votre budget du jour, en deux minutes
            </h2>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Indiquez votre solde de départ et le jour où commence votre période. Xpense fait le
              reste.
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link to="/register">
                Créer mon compte
                <ArrowRight className="size-5" aria-hidden="true" />
              </Link>
            </Button>
            <p className="mt-4 text-sm text-muted-foreground">
              Déjà inscrit ?{' '}
              <Link
                to="/login"
                className="font-semibold text-primary-text underline-offset-4 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Se connecter
              </Link>
            </p>
          </motion.div>
        </section>
      </div>

      <footer className="border-t border-border px-4 sm:px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <span className="flex items-center gap-2 font-bold">
            <img src={Logo} alt="" className="h-5" />
            <span>
              <span className="text-primary-text">X</span>pense
            </span>
          </span>
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Xpense</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
