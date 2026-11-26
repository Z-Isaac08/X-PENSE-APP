import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import PageWrapper from '../components/layout/PageWrapper';
import SEO from '../components/SEO';
import { GlassCard } from '../components/ui/glass-card';
import { cn } from '../lib/utils';

/*
 * Guide (spec §13) : uniquement les mécaniques qui ne sont pas évidentes, chacune avec un
 * exemple chiffré, lisible seule. Les écrans renvoient ici par ancre (/h/guide#periode…).
 */

const SECTIONS = [
  { id: 'reste-a-vivre', title: 'Le Reste à Vivre' },
  { id: 'periode', title: 'La période et le budget par jour' },
  { id: 'categories', title: 'Suivi, plafond ou épargne' },
  { id: 'plafonds', title: 'Plafonds et dépassements' },
  { id: 'epargne', title: 'L’épargne' },
  { id: 'charges-fixes', title: 'Les charges fixes' },
  { id: 'date-passee', title: 'Une opération à une date passée' },
  { id: 'notifications', title: 'Les notifications' },
  { id: 'suppressions', title: 'Supprimer sans fausser vos comptes' },
  { id: 'donnees', title: 'Rapports et données' },
  { id: 'ancienne-version', title: 'Vous utilisiez l’ancienne version ?' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

const Section = ({ id, children }: { id: SectionId; children: React.ReactNode }) => {
  const title = SECTIONS.find(s => s.id === id)!.title;
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="scroll-mt-24 space-y-4">
      <h2 id={`${id}-titre`} tabIndex={-1} className="text-xl md:text-2xl font-bold tracking-tight text-foreground focus:outline-none">
        {title}
      </h2>
      <div className="space-y-4 text-sm md:text-base leading-relaxed text-foreground/90 max-w-[68ch]">
        {children}
      </div>
    </section>
  );
};

/** Exemple chiffré présenté comme une addition, comme dans le rapport PDF. */
type Line = { label: string; amount: string; tone?: 'plus' | 'minus' | 'muted' };
const Example = ({ caption, lines, total }: { caption: string; lines: Line[]; total?: Line }) => (
  <figure className="rounded-2xl border border-border bg-card/60 p-4 md:p-5 max-w-[68ch]">
    <figcaption className="text-xs font-semibold text-muted-foreground mb-3">{caption}</figcaption>
    <dl className="text-sm">
      {lines.map(line => (
        <div key={line.label} className="flex items-baseline justify-between gap-4 py-1.5 border-b border-border last:border-0">
          <dt className={cn(line.tone === 'muted' ? 'text-muted-foreground' : 'text-foreground')}>{line.label}</dt>
          <dd
            className={cn(
              'tabular-nums whitespace-nowrap',
              line.tone === 'plus' && 'text-success',
              line.tone === 'minus' && 'text-danger',
              line.tone === 'muted' && 'text-muted-foreground'
            )}
          >
            {line.amount}
          </dd>
        </div>
      ))}
      {total && (
        <div className="flex items-baseline justify-between gap-4 pt-2.5 mt-1 border-t-[3px] border-double border-foreground/70 font-bold">
          <dt>{total.label}</dt>
          <dd className="tabular-nums whitespace-nowrap">{total.amount}</dd>
        </div>
      )}
    </dl>
  </figure>
);

/** Tableau à trois colonnes : opération, effet sur le Reste à Vivre, effet sur l'épargne. */
const EffectTable = ({ rows }: { rows: [string, string, string][] }) => (
  <div className="overflow-x-auto rounded-2xl border border-border bg-card/60 max-w-[68ch]">
    <table className="w-full text-sm">
      <caption className="sr-only">Effet de chaque opération sur le Reste à Vivre et sur l’épargne</caption>
      <thead>
        <tr className="text-xs text-muted-foreground text-left">
          <th scope="col" className="font-semibold p-3">Opération</th>
          <th scope="col" className="font-semibold p-3 text-right whitespace-nowrap">Reste à Vivre</th>
          <th scope="col" className="font-semibold p-3 text-right">Épargne</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([op, rav, savings]) => (
          <tr key={op} className="border-t border-border">
            <th scope="row" className="font-normal text-left p-3 text-foreground">{op}</th>
            <td className={cn('p-3 text-right tabular-nums whitespace-nowrap', rav.startsWith('+') ? 'text-success' : rav.startsWith('–') ? 'text-danger' : 'text-muted-foreground')}>{rav}</td>
            <td className="p-3 text-right tabular-nums whitespace-nowrap text-foreground">{savings}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm text-foreground max-w-[68ch]">
    {children}
  </p>
);

const GuidePage = () => {
  const { hash } = useLocation();

  // Ouverture directe d'une section depuis un lien « ? » d'un écran
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ block: 'start' });
      document.getElementById(`${id}-titre`)?.focus({ preventScroll: true });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [hash]);

  return (
    <PageWrapper>
      <SEO
        title="Guide – Xpense"
        description="Comment fonctionnent le Reste à Vivre, la période, les plafonds, l'épargne et les charges fixes dans Xpense, avec des exemples chiffrés."
      />

      <header className="space-y-3 max-w-[68ch]">
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-foreground">Guide</h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          Xpense ne fonctionne pas tout à fait comme un carnet de dépenses. Cette page explique ce
          qui n’est pas évident, avec des exemples chiffrés en FCFA. Chaque section se lit seule.
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[14rem_1fr] lg:gap-12">
        <nav aria-label="Sommaire" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-semibold text-muted-foreground mb-2">Sommaire</p>
          <ul className="space-y-1 text-sm">
            {SECTIONS.map(section => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={hash === `#${section.id}` ? 'location' : undefined}
                  className={cn(
                    'block rounded-lg px-2 py-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    hash === `#${section.id}` ? 'text-primary-text font-semibold' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-14 min-w-0">
          {/* L'essentiel */}
          <GlassCard className="p-6 md:p-7 space-y-4 max-w-[68ch]">
            <h2 className="text-lg font-bold text-foreground">L’essentiel</h2>
            <ul className="space-y-2.5 text-sm md:text-base leading-relaxed list-disc pl-5 marker:text-primary-text">
              <li>
                Le <strong>Reste à Vivre</strong> est l’argent dont vous disposez vraiment : charges
                fixes déduites, épargne mise de côté.
              </li>
              <li>
                Il ne repart jamais à zéro. La période sert seulement à calculer combien vous pouvez
                dépenser par jour.
              </li>
              <li>Toute dépense baisse le Reste à Vivre, quelle que soit sa catégorie.</li>
              <li>Seule l’épargne met de l’argent de côté. Un plafond est un repère, pas une réserve.</li>
            </ul>
          </GlassCard>

          {/* Pour bien démarrer : une vraie séquence, donc une liste numérotée */}
          <section aria-labelledby="demarrer-titre" className="space-y-4 max-w-[68ch]">
            <h2 id="demarrer-titre" className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
              Pour bien démarrer
            </h2>
            <ol className="space-y-3 text-sm md:text-base leading-relaxed list-decimal pl-5 marker:font-bold marker:text-primary-text">
              <li>
                Déclarez vos <strong>charges fixes</strong> (loyer, forfait, abonnements) dans la
                section Charges fixes de l’Accueil : votre Reste à Vivre est juste dès le premier
                jour.
              </li>
              <li>
                Ajoutez chaque <strong>revenu</strong> le jour où vous le recevez. Rien n’est à
                déclarer à l’avance.
              </li>
              <li>
                Le premier mois, rangez vos dépenses dans des catégories de <strong>suivi</strong>.
                Une fois vos habitudes connues, plafonnez celles qui dérapent.
              </li>
            </ol>
          </section>

          <Section id="reste-a-vivre">
            <p>
              C’est le chiffre principal de l’Accueil. Il part du solde que vous avez indiqué à
              l’inscription, puis évolue avec chaque opération, sans jamais repartir à zéro.
            </p>
            <Example
              caption="Exemple sur un mois"
              lines={[
                { label: 'Solde de départ, à l’inscription', amount: '150 000 FCFA', tone: 'muted' },
                { label: 'Bourse reçue', amount: '+ 75 000 FCFA', tone: 'plus' },
                { label: 'Loyer (charge fixe)', amount: '– 45 000 FCFA', tone: 'minus' },
                { label: 'Dépenses du mois', amount: '– 62 000 FCFA', tone: 'minus' },
                { label: 'Versement vers l’épargne « Ordinateur »', amount: '– 10 000 FCFA', tone: 'minus' },
              ]}
              total={{ label: 'Reste à Vivre', amount: '108 000 FCFA' }}
            />
            <p>
              Le mois suivant, le calcul continue à partir de 108 000 FCFA : rien n’est remis à
              zéro, rien n’est à reporter à la main.
            </p>
            <Note>
              Le solde de départ n’est demandé qu’une fois. Si vous vous êtes trompé, corrigez-le
              dans les <Link to="/h/settings" className="font-semibold text-primary-text underline underline-offset-2">Paramètres</Link> :
              le Reste à Vivre bouge du même écart.
            </Note>
          </Section>

          <Section id="periode">
            <p>
              Votre période budgétaire commence le jour de votre choix, entre le 1er et le 28 : par
              exemple le jour où tombe votre bourse ou votre salaire. Le bandeau de l’Accueil
              indique où vous en êtes : « Période du 5 septembre au 4 octobre, Jour 8/30 ».
            </p>
            <p>
              Le <strong>budget par jour</strong> répartit votre Reste à Vivre sur les jours qui
              restent, aujourd’hui compris.
            </p>
            <Example
              caption="Le 12 septembre, dans une période du 5 septembre au 4 octobre"
              lines={[
                { label: 'Reste à Vivre', amount: '108 000 FCFA' },
                { label: 'Jours restants, aujourd’hui compris', amount: '23 jours', tone: 'muted' },
              ]}
              total={{ label: 'Budget par jour', amount: '4 696 FCFA' }}
            />
            <p>
              Le <strong>rythme</strong> compare ce que vous dépensez en moyenne par jour depuis le
              début de la période à ce budget : serein si vous êtes en dessous, vigilance jusqu’à
              20 % au-dessus, tension au-delà ou si le Reste à Vivre devient négatif.
            </p>
            <Note>
              Changer le jour de début (« Changer le début » dans le bandeau, ou les Paramètres)
              recalcule le budget par jour et les statistiques. Votre argent, lui, ne change pas.
            </Note>
          </Section>

          <Section id="categories">
            <p>Une catégorie sert à ranger vos dépenses. Il en existe trois sortes :</p>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold text-foreground">Suivi</dt>
                <dd className="text-muted-foreground">
                  Regroupe des dépenses pour les observer, sans limite. Exemple : Transport.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">Plafond</dt>
                <dd className="text-muted-foreground">
                  Une limite par période, avec des alertes. Exemple : Loisirs, 20 000 FCFA par
                  période.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">Épargne</dt>
                <dd className="text-muted-foreground">
                  La seule qui met de l’argent de côté, alimentée par des versements. Exemple :
                  Ordinateur, objectif 200 000 FCFA.
                </dd>
              </div>
            </dl>
            <p>
              Qu’elle soit sans catégorie, en suivi ou plafonnée, une dépense de 5 000 FCFA baisse
              votre Reste à Vivre de 5 000 FCFA. Choisir une catégorie change ce que vous suivez,
              pas ce que vous avez.
            </p>
          </Section>

          <Section id="plafonds">
            <p>
              Un plafond ne met pas d’argent de côté : c’est une limite que vous vous fixez, comparée
              à vos dépenses de la période en cours.
            </p>
            <Example
              caption="Plafond Loisirs de 20 000 FCFA, 25 000 FCFA dépensés"
              lines={[
                { label: 'Plafond', amount: '20 000 FCFA', tone: 'muted' },
                { label: 'Dépensé dans Loisirs', amount: '25 000 FCFA' },
                { label: 'Dépassement signalé', amount: '5 000 FCFA', tone: 'minus' },
              ]}
              total={{ label: 'Effet sur le Reste à Vivre', amount: '– 25 000 FCFA' }}
            />
            <p>
              Vous recevez une alerte à 80 %, à 90 %, puis au dépassement, une fois chacune par
              période. La dépense n’est jamais bloquée : elle a déjà été déduite, comme toutes les
              autres.
            </p>
            <p>
              Relever le plafond à 30 000 FCFA efface le dépassement mais ne change pas le Reste à
              Vivre : un plafond ne crée pas d’argent. Le nouveau plafond vaut pour la période en
              cours et les suivantes.
            </p>
          </Section>

          <Section id="epargne">
            <p>
              Le bouton <strong>Épargne</strong> de l’Accueil sert à verser de l’argent dans une
              épargne ou à en retirer. C’est le seul moyen de mettre de l’argent de côté.
            </p>
            <EffectTable
              rows={[
                ['Verser 10 000 FCFA dans « Ordinateur »', '– 10 000', '+ 10 000'],
                ['Retirer 4 000 FCFA vers le Reste à Vivre', '+ 4 000', '– 4 000'],
                ['Retirer 4 000 FCFA et les dépenser aussitôt en courses', '0', '– 4 000'],
                ['Déplacer 3 000 FCFA vers une autre épargne', '0', '– 3 000 / + 3 000'],
              ]}
            />
            <p>
              Le retrait suivi d’une dépense ne change pas le Reste à Vivre : l’argent en était déjà
              sorti au moment du versement. Vous ne pouvez pas retirer plus que le solde de
              l’épargne.
            </p>
            <Note>
              Une épargne qui contient encore de l’argent ne peut pas être supprimée. Retirez
              d’abord son solde : cet argent revient alors visiblement dans votre Reste à Vivre.
            </Note>
          </Section>

          <Section id="charges-fixes">
            <p>
              Loyer, forfait, abonnement : une charge fixe est due en entier, à une date connue. Elle
              est déduite de votre Reste à Vivre <strong>dès le début de la période</strong> où tombe
              son échéance, qu’elle soit déjà payée ou non. Le chiffre affiché est donc toujours ce
              qui reste une fois vos engagements réglés.
            </p>
            <Example
              caption="Loyer de 45 000 FCFA prélevé le 10, période du 5 septembre au 4 octobre"
              lines={[
                { label: 'Reste à Vivre le 4 septembre', amount: '153 000 FCFA', tone: 'muted' },
                { label: 'Loyer, déduit dès le 5 septembre', amount: '– 45 000 FCFA', tone: 'minus' },
              ]}
              total={{ label: 'Reste à Vivre le 5 septembre', amount: '108 000 FCFA' }}
            />
            <p>
              Un rappel arrive 3 jours avant l’échéance. <strong>Marquer payée</strong> arrête ce
              rappel pour la période, sans changer le Reste à Vivre puisque la charge était déjà
              déduite. Le statut repart à zéro à la période suivante.
            </p>
            <p>
              Modifier le montant ou le jour s’applique à partir d’aujourd’hui : les échéances
              passées gardent l’ancien montant. <strong>Arrêter</strong> une charge supprime ses
              échéances à venir ; celles déjà passées restent comptées, car cet argent a bien été
              dépensé.
            </p>
          </Section>

          <Section id="date-passee">
            <p>
              Vous avez oublié de noter un revenu ? Saisissez-le avec sa vraie date, même si elle
              tombe dans une période terminée. Le Reste à Vivre l’intègre aussitôt, sans rien à
              recalculer. L’opération porte la mention « Ajouté à une période précédente ».
            </p>
            <Note>
              Un rapport PDF déjà téléchargé n’est pas mis à jour : il reflète vos données au moment
              de l’export, dont la date figure en bas de page. Téléchargez-le à nouveau pour inclure
              l’ajout.
            </Note>
          </Section>

          <Section id="notifications">
            <p>Xpense vous prévient dans ces cas, une seule fois par période pour chacun :</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>un plafond utilisé à 80 %, puis à 90 %, puis dépassé ;</li>
              <li>une charge fixe prélevée dans 3 jours, ou moins si vous ouvrez l’app plus tard ;</li>
              <li>un objectif d’épargne atteint, ou un retrait sur une épargne ;</li>
              <li>une dépense importante : la moitié d’un plafond, ou 20 % de vos revenus de la période ;</li>
              <li>le bilan de la période, le dernier jour ouvré, avec votre Reste à Vivre.</li>
            </ul>
          </Section>

          <Section id="suppressions">
            <p>
              Ce que vous supprimez ne fait jamais « réapparaître » d’argent : une somme dépensée
              reste dépensée.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                Supprimer une catégorie <strong>conserve ses dépenses</strong> : elles passent sans
                catégorie et comptent toujours.
              </li>
              <li>
                Supprimer une dépense payée par un retrait d’épargne supprime aussi ce retrait, et
                inversement. Son montant ne peut pas être modifié seul.
              </li>
              <li>Une épargne qui contient encore de l’argent ne peut pas être supprimée.</li>
              <li>Arrêter une charge fixe garde ses échéances passées.</li>
            </ul>
          </Section>

          <Section id="donnees">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Rapport PDF</strong> (page Analyses) : le relevé d’une période, du Reste à
                Vivre de départ à celui de fin, avec le détail par catégorie.
              </li>
              <li>
                <strong>Exports</strong> (Paramètres) : toutes vos données en JSON, ou vos opérations
                en CSV, lisible dans Excel.
              </li>
              <li>
                <strong>Réinitialiser toutes mes données</strong> efface vos opérations, catégories et
                charges fixes, puis relance la configuration. Votre compte reste actif.
              </li>
              <li>
                <strong>Supprimer mon compte</strong> efface tout, définitivement. Votre mot de passe
                est redemandé.
              </li>
            </ul>
          </Section>

          <Section id="ancienne-version">
            <p>
              La nouvelle version calcule le Reste à Vivre autrement. Votre historique reste
              consultable (opérations, rapports, exports), mais le nouveau calcul démarre le jour de
              votre passage, à partir du solde que vous avez indiqué.
            </p>
            <p>
              Si vous aviez déjà de l’argent de côté, il a été rangé dans une épargne pour ne pas
              être compté deux fois :
            </p>
            <Example
              caption="80 000 FCFA en main, dont 50 000 FCFA déjà mis de côté pour un ordinateur"
              lines={[
                { label: 'Solde indiqué', amount: '80 000 FCFA', tone: 'muted' },
                { label: 'Rangé dans l’épargne « Ordinateur »', amount: '– 50 000 FCFA', tone: 'minus' },
              ]}
              total={{ label: 'Reste à Vivre', amount: '30 000 FCFA' }}
            />
            <p>
              Vos anciens budgets marqués « charge fixe » n’envoient plus d’alerte de rythme.
              Recréez-les dans la section Charges fixes de l’Accueil pour qu’ils soient déduits à
              chaque échéance.
            </p>
          </Section>
        </div>
      </div>
    </PageWrapper>
  );
};

export default GuidePage;
