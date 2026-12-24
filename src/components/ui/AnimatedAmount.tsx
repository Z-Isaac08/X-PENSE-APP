import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../../utils';

interface AnimatedAmountProps {
  value: number;
  className?: string;
  duration?: number;
  showTrendEffect?: boolean;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Montant qui glisse vers sa nouvelle valeur.
 * L'animation part toujours de la valeur affichée à l'écran : si la valeur change pendant
 * une animation (ex. +4 000 puis −4 000 en quelques millisecondes), l'affichage finit
 * quand même sur la bonne valeur au lieu de rester figé à mi-chemin.
 */
export const AnimatedAmount: React.FC<AnimatedAmountProps> = ({
  value,
  className = '',
  duration = 800,
  showTrendEffect = true,
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [trend, setTrend] = useState<'up' | 'down' | null>(null);
  const displayRef = useRef(value); // valeur réellement affichée, même en cours d'animation
  const lastTargetRef = useRef(value);

  useEffect(() => {
    const previousTarget = lastTargetRef.current;
    lastTargetRef.current = value;

    let trendTimer: ReturnType<typeof setTimeout> | undefined;
    if (showTrendEffect && value !== previousTarget) {
      setTrend(value > previousTarget ? 'up' : 'down');
      trendTimer = setTimeout(() => setTrend(null), duration + 300);
    }

    const startValue = displayRef.current;
    if (startValue === value || prefersReducedMotion()) {
      displayRef.current = value;
      setDisplayValue(value);
      return () => clearTimeout(trendTimer);
    }

    const startTime = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const current = progress < 1 ? startValue + (value - startValue) * eased : value;
      displayRef.current = current;
      setDisplayValue(current);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(trendTimer);
    };
  }, [value, duration, showTrendEffect]);

  const trendColorClass =
    trend === 'up'
      ? 'text-success transition-colors duration-300'
      : trend === 'down'
        ? 'text-danger transition-colors duration-300'
        : 'transition-colors duration-500';

  return (
    <span className={`inline-block tabular-nums transition-transform ${trendColorClass} ${className}`}>
      {/* formatCurrency arrondit selon la devise : entier en FCFA, centimes en EUR */}
      {formatCurrency(displayValue)}
    </span>
  );
};
