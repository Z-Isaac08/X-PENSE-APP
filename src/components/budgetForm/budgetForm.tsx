import { Link } from 'react-router';
import { CirclePlus, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore, type BudgetType } from '../../stores/budgetStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, amountInputMode } from '../../utils';
import { Button } from '../ui/button';
import HeaderForm from '../ui/HeaderForm';
import { Input } from '../ui/input';

const BudgetForm = ({
  standalone = true,
  onSuccess,
}: {
  standalone?: boolean;
  onSuccess?: () => void;
}) => {
  const [newBudget, setNewBudget] = useState({ name: '', amount: '' });
  const [budgetType, setBudgetType] = useState<BudgetType>('capped');
  const [loading, setLoading] = useState(false);
  const { verifyBudgetName, addBudget } = useBudgetStore();
  const { user } = useUserStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newBudget.name.trim() === '') {
      toast.error('Veuillez entrer le nom de la catégorie.');
      return;
    }

    if ((budgetType === 'capped' || budgetType === 'savings') && newBudget.amount.trim() === '') {
      toast.error(
        budgetType === 'capped'
          ? 'Veuillez définir le plafond de dépense.'
          : "Veuillez entrer le montant de l'objectif d'épargne."
      );
      return;
    }

    try {
      setLoading(true);
      const names = verifyBudgetName();

      if (names.some(n => n.toLowerCase() === newBudget.name.trim().toLowerCase())) {
        toast.error('Catégorie existante');
        return;
      }

      const budget: any = {
        name: newBudget.name.trim(),
        type: budgetType,
      };

      if (budgetType === 'capped' || budgetType === 'savings') {
        budget.amount = cleanAmountInput(newBudget.amount);
      }

      await addBudget(user!.id, budget);
      toast.success('Catégorie ajoutée avec succès !');
      setNewBudget({ name: '', amount: '' });
      setBudgetType('capped');
      if (onSuccess) onSuccess();
    } catch (error) {
      toast.error("Erreur lors de l'ajout du budget.");
    } finally {
      setLoading(false);
    }
  };

  const typeOptions: { id: BudgetType; label: string; desc: string; icon: any }[] = [
    {
      id: 'capped',
      label: 'Budget plafonné',
      desc: 'Fixez une limite de dépenses, sans réserver d’argent',
      icon: ShieldCheck,
    },
    {
      id: 'tracking',
      label: 'Suivi libre',
      desc: 'Suivez vos dépenses sans contrainte',
      icon: TrendingUp,
    },
    {
      id: 'savings',
      label: 'Objectif d’épargne',
      desc: 'Cagnotte avec montant cible à atteindre',
      icon: Target,
    },
  ];

  return (
    <div
      className={`${
        standalone
          ? 'mt-8 p-6 bg-card/70 backdrop-blur-xl border border-border rounded-3xl shadow-sm'
          : ''
      } text-[#1f1f1f] dark:text-neutral-100 relative w-full`}
    >
      <form className="flex flex-col h-full justify-between gap-6" onSubmit={handleSubmit}>
        {standalone && <HeaderForm title="Nouvelle catégorie" />}

        {/* Sélecteur de type sous forme de cartes élégantes */}
        <div className="space-y-3">
          <p id="budgetform-type-de-categorie-groupe" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Type de catégorie
          </p>
          <p className="text-xs text-muted-foreground">
            Suivi, plafond ou épargne ?{' '}
            <Link to="/h/guide#categories" className="font-semibold text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
              Lequel choisir
            </Link>
          </p>
          <div role="group" aria-labelledby="budgetform-type-de-categorie-groupe" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {typeOptions.map(opt => {
              const Icon = opt.icon;
              const isSelected = budgetType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBudgetType(opt.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-primary bg-primary/10 dark:bg-primary/15 shadow-sm ring-1 ring-ring/30'
                      : 'border-border bg-white/50 dark:bg-white/[0.02] hover:border-neutral-300 dark:hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      size={16}
                      className={isSelected ? 'text-primary-text' : 'text-muted-foreground'}
                    />
                    <span
                      className={`text-xs font-bold ${
                        isSelected
                          ? 'text-primary-text dark:text-white'
                          : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-tight">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Champ nom */}
        <div className="space-y-1.5">
          <label htmlFor="budgetform-nom-de-la-categorie" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            Nom de la catégorie *
          </label>
          <Input
            id="budgetform-nom-de-la-categorie"
            type="text"
            value={newBudget.name}
            placeholder="Ex: Alimentation, Transports, Loisirs..."
            onChange={e => setNewBudget({ ...newBudget, name: e.target.value })}
            required
            className="h-12"
          />
        </div>

        {(budgetType === 'capped' || budgetType === 'savings') && (
          <div className="space-y-1.5">
            <label htmlFor="budgetform-champ" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {budgetType === 'capped' ? 'Plafond de dépense *' : 'Objectif cible *'}
            </label>
            <Input
              inputMode={amountInputMode()}
              id="budgetform-champ"
              type="text"
              value={newBudget.amount}
              placeholder={
                budgetType === 'capped' ? 'Montant maximum (ex: 300)' : 'Montant cible (ex: 1000)'
              }
              onChange={e =>
                setNewBudget({ ...newBudget, amount: formatAmountInput(e.target.value) })
              }
              required
              className="h-12"
            />
          </div>
        )}

        <Button
          type="submit"
          variant="glow"
          size="lg"
          isLoading={loading}
          className="w-full gap-2 text-sm font-bold mt-2"
        >
          <CirclePlus size={18} />
          <span>Créer la catégorie</span>
        </Button>
      </form>
    </div>
  );
};

export default BudgetForm;
