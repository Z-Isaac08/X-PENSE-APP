# 📘 SPÉCIFICATION XPENSE V2 — VERSION RÉVISÉE

## _Du carnet de dépenses au Copilote Financier Proactif pour Étudiants et Jeunes Actifs_

> Cette version corrige les zones ambiguës ou contradictoires de la spec initiale. Le design visuel (glassmorphism, primitives UI) est traité séparément et n'est pas repris ici. Le Category Studio est retiré de la roadmap.

---

## 📑 TABLE DES MATIÈRES

1. [Vision & Philosophie du Produit](#1-vision--philosophie-du-produit)
2. [Garanties de Non-Régression](#2-garanties-de-non-régression)
3. [Le Moteur « Reste à Vivre » & Période Budgétaire Personnalisée](#3-le-moteur--reste-à-vivre--&-période-budgétaire-personnalisée)
4. [Charges Fixes : Entité Distincte des Budgets Variables](#4-charges-fixes--entité-distincte-des-budgets-variables)
5. [Revenus, Dépenses, Transferts : l'épargne est la seule enveloppe](#5-revenus-dépenses-transferts--lépargne-est-la-seule-enveloppe)
6. [Centre de Notifications & Moteur de Déclencheurs](#6-centre-de-notifications--moteur-de-déclencheurs)
7. [Onboarding](#7-onboarding)
8. [Modules Spécifiques : Repas & Courses](#8-modules-spécifiques--repas--courses)
9. [Profil & Paramètres (Souveraineté des Données & RGPD)](#9-profil--paramètres-souveraineté-des-données--rgpd)
10. [Chatbot & Simulation d'Arbitrage](#10-chatbot--simulation-darbitrage)
11. [SEO — Objectif Réaliste](#11-seo--objectif-réaliste)
12. [Matrice d'Implémentation & Feuille de Route](#12-matrice-dimplémentation--feuille-de-route)
13. [Manuel Utilisateur — Structure](#13-manuel-utilisateur--structure)

---

## 1. VISION & PHILOSOPHIE DU PRODUIT

**Xpense est le copilote financier proactif des étudiants et jeunes actifs.** Il transforme des chiffres froids en capacités de dépense immédiates et compréhensibles :

- 🎯 Combien puis-je dépenser aujourd'hui ?
- 🎯 Combien puis-je dépenser cette semaine ?
- 🎯 Quel est mon vrai reste à vivre après charges fixes et épargne ?

Rien ne change ici par rapport à la version initiale.

---

## 2. GARANTIES DE NON-RÉGRESSION

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           SOCLE INTANGIBLE                              │
├─────────────────────────────────────────────────────────────────────────┤
│  1. SYSTÈME DES REVENUS (INCOMES) : indispensable au calcul du reste    │
│     à vivre.                                                             │
│  2. SYSTÈME DES DÉPENSES (EXPENSES) : CRUD complet, filtres, tags.      │
│  3. FIRESTORE : users/{userId} (profil et préférences dans le document) │
│     + sous-collections budgets, expenses, incomes, transfers,           │
│     fixedCharges, notifications, chats.                                 │
│  4. AUTHENTIFICATION : Firebase Auth (Google + Email/Pass).             │
│  5. MULTI-DEVISES : FCFA (XOF/XAF) et EUR (€). USD et GBP ne sont pas   │
│     retenus (décision du 26/11/2026, voir §9.2).                        │
│  6. EXPORT / RAPPORTS PDF : conservé et enrichi.                        │
└─────────────────────────────────────────────────────────────────────────┘
```

### Règles d'or

1. Les revenus ne sont jamais supprimés du modèle : ils restent la première brique du calcul du reste à vivre.
2. Les budgets existants (`capped`, `tracking`, `savings`) restent fonctionnels tels quels.
3. **Nouveau** : les charges fixes deviennent une collection à part (`fixedCharges`), pas un flag sur un budget `capped` — voir §4 pour la justification.
4. **Nouveau** : toute date de calcul (mois courant, semaine courante) passe par un utilitaire central de période — voir §3.2. Aucun nouveau code ne doit appeler `date.getMonth()` directement pour déterminer une période budgétaire.

---

## 3. LE MOTEUR « RESTE À VIVRE » & PÉRIODE BUDGÉTAIRE PERSONNALISÉE

### 3.1 La formule — un grand livre continu, pas un compteur qui se réinitialise

Le Reste à Vivre n'est **pas remis à zéro à chaque nouvelle période**. C'est un grand livre (ledger) continu depuis le premier jour d'utilisation de l'app :

$$\text{Reste à Vivre Réel (à l'instant T)} = \text{Solde Initial (onboarding)} + \sum \text{tous les revenus} - \sum \text{toutes les charges fixes échues} - \sum \text{toutes les dépenses} \pm \sum \text{transferts (pot} \leftrightarrow \text{épargne)}$$

$$\text{Budget Quotidien} = \frac{\text{Reste à Vivre Réel}}{\text{Jours Restants dans la Période courante}}$$

La **période** (§3.2) n'est donc **qu'une fenêtre de lecture** utilisée pour calculer le rythme et le budget quotidien recommandé — ce n'est pas une frontière comptable qui déclenche un "report de solde" d'un mois à l'autre. Il n'y a rien à reporter : la somme roule simplement, sans interruption.

Conséquences concrètes de ce choix :

1. **Pas de recalcul en cascade.** Si un revenu est ajouté rétroactivement dans une période déjà close (§3.2), il suffit de l'ajouter à la somme — aucune notion de "solde de fin de période à recopier" n'existe, donc rien à reconstruire.
2. **Seules les charges fixes se répètent explicitement** à chaque échéance — elles sont régénérées automatiquement chaque période (le loyer se re-déduit chaque mois, ce n'est pas une dépense unique qu'on paierait une fois pour toutes).
3. **Le solde initial n'est saisi qu'une seule fois**, à l'onboarding — c'est le point de départ du grand livre, jamais resaisi ensuite.
4. **Toutes les dépenses comptent, quelle que soit leur catégorie** (aucune, `tracking` ou `capped`). Catégoriser une dépense ne change jamais son effet sur le Reste à Vivre. Un plafond `capped` est un repère de comportement, pas une réserve d'argent (§5.3).
5. **L'épargne est la seule exception.** Elle n'est pas pré-retirée d'avance : un versement vers une épargne baisse le Reste à Vivre au moment où il est effectué, et un retrait le remonte (§5.2).

Les charges fixes restent soustraites **en bloc, dès le premier jour où elles échoient**, pas suivies avec une logique de "consommation progressive". Une charge fixe n'est pas dépensée à 30%, 60%, 80% — elle est due en entier, qu'elle ait été payée ou non au moment du calcul.

### 3.2 Période budgétaire personnalisée — la fonction centrale

Le réglage "jour de début du mois budgétaire" (1er, 5, 25...) implique qu'**aucun module ne doit calculer sa propre notion de "mois courant"**. Une seule fonction fait foi :

```ts
// utils/period.ts
export const getCurrentPeriod = (startDay: number, referenceDate = new Date()) => {
  // Retourne { start: Date, end: Date, daysTotal: number, daysElapsed: number, daysRemaining: number }
  // Si referenceDate.getDate() < startDay, la période a commencé le mois précédent.
};
```

Tout calcul qui filtre aujourd'hui sur `d.getMonth() === currentMonth && d.getFullYear() === currentYear` (reste à vivre, moteur de notifications, bilan hebdomadaire, comparaison mois précédent) doit être réécrit pour utiliser `getCurrentPeriod()`. C'est un prérequis technique à traiter **avant** d'exposer le réglage dans les Paramètres — sinon le champ existe dans l'UI mais ne change rien au comportement réel, ou pire, casse les calculs pour les utilisateurs qui le modifient.

### 3.2bis Bandeau de période — obligatoire

Puisque le Reste à Vivre est un grand livre continu (§3.1) et que la période n'en est qu'une fenêtre de lecture, l'utilisateur doit **toujours** savoir dans quelle période il se trouve et où il en est. Un bandeau permanent (Dashboard + écrans principaux) affiche : _"Période du 5 septembre au 4 octobre — Jour 8/30"_.

### 3.2ter Revenus (ou dépenses) datés rétroactivement

Une transaction peut être ajoutée avec une date antérieure au début de la période courante — ex : on est le 6, la période a démarré le 5, mais le revenu a réellement été perçu le 2 (période précédente). C'est autorisé : le grand livre continu absorbe naturellement ce cas (§3.1, conséquence 1), sans recalcul en cascade. Deux règles d'UX pour éviter la confusion :

- Un badge discret _"Ajouté à une période précédente"_ sur la transaction concernée.
- Si l'utilisateur a déjà exporté un rapport PDF couvrant cette période avant l'ajout rétroactif, le rapport déjà généré n'est **pas** régénéré automatiquement — voir la note au §9.3.

### 3.3 Définition du "rythme actuel"

Pour comparer rythme actuel et rythme recommandé, le rythme actuel se calcule comme :

$$\text{Rythme Actuel} = \frac{\text{Dépenses Variables Engagées depuis le début de la période}}{\text{Jours écoulés dans la période}}$$

C'est une moyenne depuis le début de la période, pas la dépense du jour seul (trop bruitée) ni une moyenne glissante sur 7 jours (qui demanderait une fenêtre de données supplémentaire pour rien). Elle est recalculée à chaque nouvelle dépense mais reste stable dans le temps.

### 3.4 Zones de santé financière (inchangé)

- 🟢 Sérénité : rythme actuel ≤ rythme recommandé.
- 🟠 Vigilance : dépassement de 1% à 20%.
- 🔴 Tension : dépassement > 20%.

---

## 4. CHARGES FIXES : ENTITÉ DISTINCTE DES BUDGETS VARIABLES

### 4.1 Pourquoi séparer

Un loyer ou un abonnement n'est pas "plafonnable" au sens où un budget `capped` l'est : on ne dépense pas "82% de son loyer", on le paie en entier à une date connue. Réutiliser le type `capped` avec un flag `isFixedCharge` fait hériter les charges fixes de toute la logique d'alerte de rythme (paliers 80/90/dépassement) — ce qui produit des notifications absurdes ("Attention rythme : tu as utilisé 85% de ton budget Loyer").

### 4.2 Modèle proposé

```ts
interface FixedChargeInterface {
  id: string;
  name: string; // "Loyer", "Forfait mobile", "Netflix"
  amount: number;
  dueDay: number; // jour du mois où la charge est prélevée (1-28)
  paidPeriods?: string[]; // périodes (clé de début, ex. "2026-09-05") où la charge est payée
  category?: string; // pour l'affichage / les rapports uniquement
}
```

Les charges fixes :

- sont soustraites en bloc du reste à vivre dès le calcul de la période (§3.1), qu'elles soient marquées payées ou non — le but est de savoir combien il reste **après** engagement certain, pas après paiement effectif ;
- n'entrent **pas** dans le moteur de déclencheurs de rythme (§6) — au maximum, une notification simple "Ta charge Loyer (450€) tombe dans 3 jours" le jour J-3, sans logique de palier ;
- apparaissent séparément dans le Dashboard, pas mélangées à la liste des budgets variables.

---

## 5. REVENUS, DÉPENSES, TRANSFERTS : L'ÉPARGNE EST LA SEULE ENVELOPPE

C'est le cœur du moteur financier. Une seule règle le gouverne : **l'argent sort du pot commun (Reste à Vivre) au moment où il est réellement dépensé, ou au moment où il est explicitement mis de côté dans une épargne.** Un plafond, lui, ne déplace jamais d'argent.

### 5.1 Trois types de mouvements

| Type       | Définition                                                                                                                | Lié à un budget ?                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `income`   | Argent réel qui entre (salaire, bourse, aide, don)                                                                        | **Jamais**. Un champ "source" en texte libre (ex : "Salaire", "Oncle") suffit pour le reporting — aucun effet de calcul.       |
| `expense`  | Argent réellement consommé                                                                                                | Optionnel : aucune catégorie, `tracking` ou `capped`. Catégoriser une dépense ne change jamais son effet sur le Reste à Vivre. |
| `transfer` | Déplacement interne d'argent déjà comptabilisé entre le pot commun et une **épargne** (`savings`), ou entre deux épargnes | Toujours une épargne — c'est sa raison d'être                                                                                  |

### 5.2 Les trois types de catégories

| Type       | Retient de l'argent ?                    | Rôle                                                                                                  |
| ---------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `tracking` | Non                                      | Observation : regrouper des dépenses sans plafond                                                     |
| `capped`   | **Non**                                  | **Plafond indicatif par période** : une limite de comportement avec alertes, pas une réserve d'argent |
| `savings`  | **Oui** — c'est la seule vraie enveloppe | Cagnotte alimentée par transferts depuis le pot (objectif, coussin, projet)                           |

Effets sur le Reste à Vivre (RAV) :

| Mouvement                                                           | Effet sur le RAV                   | Effet local                                                                    |
| ------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| `income` (revenu simple)                                            | **+** montant                      | —                                                                              |
| `expense` (libre, `tracking` ou `capped`)                           | **−** montant                      | Alimente les stats de la catégorie ; pour un `capped`, se compare au plafond   |
| `transfer` : pot → `savings` (versement)                            | **−** montant                      | Augmente le solde net de l'épargne                                             |
| `transfer` : `savings` → pot (retrait simple)                       | **+** montant                      | Diminue le solde net de l'épargne                                              |
| `transfer` + `expense` liés : retrait d'épargne directement dépensé | **0** net (+ puis −, même montant) | Le solde de l'épargne diminue, la catégorie cible enregistre une vraie dépense |
| `transfer` : `savings` → `savings`                                  | **0**                              | Déplace du solde entre deux épargnes                                           |

Un retrait d'épargne ne peut pas dépasser le solde net disponible dans cette épargne.

### 5.3 Le plafond d'un budget `capped`

Le plafond est un **nombre par période**, pas de l'argent mis de côté :

- Créer un budget Loisirs à 20 000 FCFA ne bouge aucun argent. Le RAV reste inchangé.
- Chaque dépense dans Loisirs baisse directement le RAV et se compare au plafond (« Dépensé 2 500 / Reste 17 500 »).
- Les alertes 80 % / 90 % / dépassement (§6) se calculent sur le plafond, via `getCurrentPeriod()`.
- Un **dépassement** est une simple alerte : le RAV a déjà été débité de la dépense, il n'y a aucun mouvement d'argent à générer.
- **Augmenter le plafond** = modifier ce nombre. Il s'applique à la période en cours et aux suivantes, et n'a **aucun effet sur le RAV** : relever un plafond ne crée pas d'argent. Le vrai garde-fou reste le RAV (alerte de découvert).
- Pas de « plafond temporaire » en V2 : pour une hausse ponctuelle, on modifie puis on rétablit.

**Pourquoi pas de réserve d'argent sur un `capped` :** transférer 20 000 vers une catégorie plafonnée revient à parier que l'utilisateur les dépensera. L'argent non dépensé serait bloqué hors du pot, ce qui obligerait à inventer une règle de retour en fin de période (rappel, rapatriement, reset) — exactement la mécanique que le grand livre continu (§3.1) cherche à éviter. Une épargne n'a pas ce problème : son argent n'est pas censé être consommé et n'a pas d'échéance.

### 5.4 Cas particulier : un revenu ponctuel pour un usage précis

L'oncle donne 200 € et on veut plus de marge sur Loisirs :

1. Ajouter les 200 € comme `income` simple : le RAV monte de 200 €.
2. Si on veut plus de marge dans la catégorie, on relève son plafond à la main (§5.3).

Il n'y a plus de lien entre un revenu et un budget : un revenu rejoint toujours le pot commun.

### 5.5 Schéma de données

```ts
interface TransferInterface {
  id: string;
  amount: number;
  direction: 'pot_to_savings' | 'savings_to_pot' | 'savings_to_savings';
  budgetId: string; // l'épargne source ou cible (budget de type "savings")
  targetBudgetId?: string; // uniquement pour "savings_to_savings"
  linkedExpenseId?: string; // pour "retrait + dépense immédiate" (§5.2)
  date: string;
}
```

Pour un budget `capped`, `amount` est le plafond de la période. Pour un budget `savings`, `amount` est l'objectif à atteindre.

### 5.6 UI

Formulaires distincts, pour rendre les confusions structurellement impossibles :

- **"Ajouter un revenu"** : montant, source (texte libre), date. Pas de champ budget.
- **"Ajouter une dépense"** : montant, catégorie (optionnelle : `tracking` ou `capped`), date. Le formulaire ne propose pas les épargnes : un retrait d'épargne passe par l'écran dédié.
- **"Verser / Retirer"** : réservé aux épargnes. Le sélecteur ne liste que les budgets `savings`. Sens : versement / retrait simple / retrait + dépense immédiate (avec choix de la catégorie cible dans ce dernier cas). Sur le dashboard, le bouton doit être libellé « Épargne » pour ne pas laisser croire qu'il concerne les plafonds.
- **Modifier le plafond** d'un budget `capped` : édition directe du budget.

---

## 6. CENTRE DE NOTIFICATIONS & MOTEUR DE DÉCLENCHEURS

### 6.1 Schéma de notification enrichi

Pour que les tabs de filtrage annoncés (`Alertes Rythme`, `Épargne & Victoires`, `Bilans Hebdos`) fonctionnent réellement, le schéma actuel (`type: alert|income|expense`) ne suffit pas — il faut un champ dédié :

```ts
interface NotificationInterface {
  // ... champs existants
  category:
    | 'pace'
    | 'overspend'
    | 'savings_goal'
    | 'savings_drop'
    | 'weekly_summary'
    | 'high_expense'
    | 'fixed_charge_reminder';
}
```

Les filtres de l'UI se branchent sur `category`, pas sur `type`.

### 6.2 Le moteur de déclencheurs (rappel du fichier déjà consolidé)

- **Rythme d'un budget plafonné** : deux paliers, 80 % puis 90 % du plafond, chacun notifié une seule fois par période (si le premier palier franchi est 90 %, seul celui-ci est notifié). Calculé sur les dépenses de la catégorie via `getCurrentPeriod()`.
- **Dépassement de plafond** : notifié dès que les dépenses de la période dépassent le plafond. Le message indique l'excédent et propose l'action « Augmenter le plafond ». C'est un signal, pas un mouvement d'argent : le Reste à Vivre a déjà été débité (§5.3).
- **Épargne** : objectif atteint (`netSaved >= goal`), ou recul suite à un retrait — une fois par période.
- **Bilan périodique** : dernier jour ouvré de la période, pas figé sur "dimanche" si la période personnalisée ne tombe pas un dimanche. Il affiche le vrai Reste à Vivre. Si l'app n'a pas été ouverte ce jour-là, un bilan de rattrapage de la période écoulée est envoyé dans les 7 premiers jours de la suivante.
- **Rappel charge fixe** : J-3 avant la prochaine échéance (y compris d'un mois sur l'autre), une fois par échéance, sauf si la charge est marquée payée pour la période de cette échéance. Rattrapé jusqu'au jour J si l'app n'a pas été ouverte à J-3.
- **Dépense ponctuelle importante** : dédoublonnée par ID de dépense, pas par date.

---

## 7. ONBOARDING

```
┌────────────────────────────────────────────────────────────────────────┐
│                     ONBOARDING WIZARD (STEPPER)                        │
├────────────────────────────────────────────────────────────────────────┤
│ ÉTAPE 0 : Devise & Profil (Étudiant / Jeune Pro)                       │
│ ÉTAPE 1 : Jour de début de la période budgétaire (1, 5, 25...)         │
│ ÉTAPE 2 : Solde actuel (argent réellement disponible aujourd'hui)      │
│ ÉTAPE 3 : Charges Fixes (nouvelle entité — voir §4)                    │
│ ÉTAPE 4 : Créer une enveloppe d'épargne (optionnel — nom + objectif,   │
│           sans versement immédiat, voir §5)                           │
│ RÉSULTAT : Premier Reste à Vivre Réel = Solde Actuel − Charges Fixes   │
└────────────────────────────────────────────────────────────────────────┘
```

Pas d'étape "revenus du mois" à l'onboarding : les revenus (salaire, bourse, job) sont ajoutés au fil de l'eau via le formulaire "Ajouter un revenu" (§5.6), comme n'importe quelle transaction — il n'y a pas de valeur à les faire déclarer une fois à l'avance dans un wizard, ils seront de toute façon ressaisis à chaque réception réelle.

L'étape 4 crée uniquement la catégorie d'épargne (nom, objectif cible) — aucun montant n'y est transféré à ce stade. L'utilisateur verse quand il le souhaite via l'écran dédié (§5.6), ce qui déclenche alors la baisse du Reste à Vivre correspondante.

### 7.1 Chaque étape doit expliciter sa conséquence — pas juste collecter une donnée

Vu la complexité du modèle (grand livre continu, enveloppes, transferts), l'onboarding ne doit jamais présenter un champ sans dire à quoi il sert concrètement dans le calcul. Une ligne d'explication contextuelle sous chaque champ, avec un exemple chiffré si possible :

| Étape                         | Explication affichée                                                                                                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jour de début de période      | _"Ton mois budgétaire ira du 5 de ce mois au 4 du mois suivant. Toutes tes statistiques (rythme, bilans) se basent sur cette fenêtre."_                                                                                                                                 |
| Solde actuel                  | _"Cet argent s'ajoute à ton Reste à Vivre dès aujourd'hui — il ne sera plus jamais redemandé, c'est ton point de départ."_                                                                                                                                              |
| Charge fixe + jour d'échéance | _"Le montant est réservé pour la prochaine échéance à venir dans cette période. Une échéance déjà passée à la date de ton solde de départ n'est pas déduite une seconde fois. Vérifie le jour saisi : il détermine la prochaine déduction et le rappel 3 jours avant."_ |
| Enveloppe d'épargne           | _"On crée juste l'objectif (ex : 200€ pour un ordi). Rien n'est retiré de ton Reste à Vivre tant que tu n'auras pas fait un premier versement."_                                                                                                                        |

Cette exigence documentaire est aussi valable pour toute future étape ajoutée à l'onboarding : pas de champ "silencieux" dont l'effet sur le Reste à Vivre n'est pas expliqué au moment de la saisie.

---

## 8. MODULES SPÉCIFIQUES : REPAS & COURSES

- **Module Repas** : comparateur Resto U / Cuisine maison / Fast-food — inchangé.
- **Module Courses** : suivi par ticket de caisse — inchangé.
- **Objectifs d'Épargne Projets** : cagnottes visuelles, alimentées par transfert (voir §5 : l'épargne est la seule vraie enveloppe).

---

## 9. PROFIL & PARAMÈTRES (SOUVERAINETÉ DES DONNÉES & RGPD)

### 9.1 Suppression de compte — architecture correcte

La suppression en cascade (`budgets`, `expenses`, `incomes`, `notifications`, `fixedCharges`) ne doit **pas** être une boucle de `delete()` côté client :

- Firestore limite un batch à 500 écritures — un utilisateur avec un historique long peut dépasser cette limite.
- Un client authentifié ne devrait pas avoir de droit d'écriture large sur des collections entières, même les siennes, pour limiter la surface d'un bug ou d'une faille XSS.

**Implémentation retenue** : une fonction serverless Vercel, `api/account.js`, qui exécute la suppression en cascade côté serveur avec les droits admin (`firebase-admin`, suppression récursive sans limite de lot). Les Cloud Functions Firebase demandent le forfait payant Blaze ; l'app est déjà déployée sur Vercel.

- Le navigateur envoie seulement son jeton Firebase ; l'identifiant de l'utilisateur est lu dans le jeton, jamais dans la requête.
- Deux actions : `reset_data` (toutes les sous-collections, l'onboarding est relancé, le compte reste) et `delete_account` (document, sous-collections et compte Auth).
- La suppression du compte exige une connexion de moins de 5 minutes : le mot de passe est redemandé.
- La clé du compte de service est stockée dans la variable d'environnement Vercel `FIREBASE_SERVICE_ACCOUNT`, jamais dans le dépôt.
- Les règles Firestore (`firestore.rules`) limitent chaque utilisateur à `users/{uid}` et à ses sous-collections connues.

### 9.2 Devises supportées

Seules FCFA (XOF/XAF) et EUR sont supportées. USD et GBP ne sont pas retenus (décision du 26/11/2026) : ils ne correspondent pas à un besoin identifié du public visé.

### 9.3 Export & portabilité (inchangé)

Export JSON complet (préférences, catégories, dépenses, revenus, transferts, charges fixes), CSV des transactions, rapport PDF par période budgétaire.

> **À préciser plus tard** : comment le PDF gère une transaction ajoutée rétroactivement dans une période déjà exportée (§3.2ter). Piste de départ : le PDF reflète l'état des données au moment de la génération, avec une mention explicite de la date d'export — pas de régénération automatique. Le format exact (recalcul à la demande ou export figé définitivement) reste à trancher.

---

## 10. CHATBOT & SIMULATION D'ARBITRAGE

Le chatbot doit répondre à des questions comme _"Puis-je acheter ce jeu à 40€ ce soir ?"_ sans jamais écrire de donnée réelle. Ça implique une fonction de simulation isolée du moteur réel :

```ts
export const simulateExpenseImpact = (
  amount: number,
  currentRemaining: number,
  daysRemainingInPeriod: number
) => {
  const newRemaining = currentRemaining - amount;
  const newDailyRate = newRemaining / daysRemainingInPeriod;
  return { newRemaining, newDailyRate, isSafe: newDailyRate >= 0 };
};
```

Cette fonction ne touche à aucun store, ne crée aucune dépense, et est strictement séparée du moteur de notifications (§6) pour éviter tout risque d'écriture accidentelle en base pendant une conversation.

---

## 11. SEO — OBJECTIF RÉALISTE

L'app est authentifiée : au-delà de la page d'accueil publique, il n'y a rien à indexer, et aucune balise ou sitemap ne garantit un classement n°1 sur Google — ça dépend du contenu, des backlinks et de la concurrence, pas uniquement de la technique. Objectif révisé, atteignable et mesurable :

- Données structurées JSON-LD (`WebApplication`) sur la page publique uniquement.
- Balisage Open Graph correct pour un bon rendu au partage.
- `sitemap.xml` / `robots.txt` propres.
- Core Web Vitals corrects (objectif raisonnable : score PageSpeed > 80, pas 95+ comme promesse ferme).

Pas de section "Masterplan Rank #1" dans la roadmap produit.

---

## 12. MATRICE D'IMPLÉMENTATION & FEUILLE DE ROUTE

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ PHASE 1 : FONDATIONS DU MOTEUR (bloquant pour tout le reste)                │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. getCurrentPeriod() — utilitaire central de période (§3.2), branché        │
│    partout où une notion de "mois courant" existe aujourd'hui.              │
│ 2. Entité FixedCharge distincte des budgets capped (§4).                    │
│ 3. Revenus/dépenses/transferts : types income/expense/transfer, plafonds   │
│    `capped` indicatifs, transferts limités à l'épargne, formulaires         │
│    distincts (§5).                                                          │
│ 4. Moteur de notifications consolidé + champ `category` (§6).              │
├─────────────────────────────────────────────────────────────────────────────┤
│ PHASE 2 : ONBOARDING & DASHBOARD                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. Wizard d'onboarding avec étape "période budgétaire" (§7).                │
│ 2. Dashboard : Reste à Vivre + Budget Quotidien basés sur le nouveau moteur.│
├─────────────────────────────────────────────────────────────────────────────┤
│ PHASE 3 : PARAMÈTRES, RGPD & CHATBOT                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. Suppression en cascade côté serveur via api/account (§9.1).             │
│ 2. Devises : FCFA et EUR uniquement (§9.2).                                │
│ 3. Fonction de simulation isolée pour le chatbot (§10).                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ PHASE 4 : MODULES & SEO RÉALISTE                                            │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. Modules Repas & Courses.                                                  │
│ 2. SEO technique de base sur la page publique (§11).                       │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 13. MANUEL UTILISATEUR — STRUCTURE

L'app repose sur des mécaniques qui ne sont pas intuitives pour un carnet de dépenses classique (grand livre continu, épargne comme seule enveloppe, plafonds indicatifs). Un manuel dédié est nécessaire — mais volontairement limité aux mécaniques non-évidentes, pas à la navigation de l'UI (l'interface doit se suffire à elle-même pour "comment ajouter une dépense").

### 13.1 Ce que le manuel doit couvrir, avec un exemple chiffré pour chacun

1. **L'épargne, seule enveloppe** — pourquoi un versement baisse le Reste à Vivre et un retrait le remonte (exemple : versement de 10 000 FCFA vers « Ordinateur » → RAV −10 000 ; retrait de 4 000 → RAV +4 000 ; retrait de 4 000 dépensé aussitôt en courses → RAV inchangé).
2. **Le plafond indicatif et le dépassement** (§5.3) — un plafond ne déplace pas d'argent (exemple : plafond Loisirs 20 000, dépense de 25 000 → alerte de dépassement, le RAV a baissé de 25 000 ; relever le plafond à 30 000 ne change pas le RAV).
3. **Le grand livre continu** — pourquoi le Reste à Vivre ne "redémarre" pas à zéro chaque période, et ce que représente le bandeau de période (§3.2bis).
4. **Différence `tracking` / `capped` / `savings`** — quand utiliser quoi, avec la recommandation "tracking d'abord, capped ensuite une fois les habitudes connues" déjà établie dans la conversation produit.
5. **Charges fixes récurrentes vs plafonds variables** — pourquoi un loyer n'est pas un budget comme les autres (§4.1).
6. **Revenus rétroactifs** — ce qu'il se passe si on ajoute un revenu daté d'une période déjà close (§3.2ter).

### 13.2 Ce que le manuel ne couvre pas

Pas de pas-à-pas sur les actions évidentes (cliquer sur "+", remplir un formulaire, naviguer entre les onglets) — ce n'est pas de la documentation produit, c'est un aveu que l'UI n'est pas claire. Si un geste a besoin d'être documenté au-delà de son _impact financier_, c'est un signal à remonter en design, pas à combler par plus de texte.

### 13.3 Emplacement

Accessible depuis les Paramètres et en lien contextuel directement depuis les écrans concernés (ex : un "?" à côté du bandeau de période renvoie à la section 13.1.3 du manuel). Pas un document unique à parcourir de bout en bout — chaque section doit pouvoir être lue isolément, avec son exemple, sans dépendre des autres.

---

_Cette version révisée sert de référence technique pour Xpense V2 — le Design System et le Category Studio font l'objet de documents séparés._
