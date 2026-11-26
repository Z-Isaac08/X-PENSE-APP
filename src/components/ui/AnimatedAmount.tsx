import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../../utils';

interface AnimatedAmountProps {
  value: number;
  className?: string;
  duration?: number;
  showTrendEffect?: boolean;
}

export const AnimatedAmount: React.FC<AnimatedAmountProps> = ({
  value,
  className = '',
  duration = 800,
  showTrendEffect = true,
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [trend, setTrend] = useState<'up' | 'down' | null>(null);
  const prevValueRef = useRef(value);
  const isInitialMount = useRef(true);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // Ne pas animer depuis 0 lors du premier chargement
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = prevValueRef.current;
    const endValue = value;

    if (startValue === endValue) return;

    if (showTrendEffect) {
      setTrend(endValue > startValue ? 'up' : 'down');
      const timer = setTimeout(() => setTrend(null), duration + 300);
      return () => clearTimeout(timer);
    }
  }, [value, duration, showTrendEffect]);

  useEffect(() => {
    if (isInitialMount.current) return;

    const startValue = prevValueRef.current;
    const endValue = value;
    if (startValue === endValue) return;

    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Easing function : easeOutCubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentVal = startValue + (endValue - startValue) * easeProgress;

      setDisplayValue(currentVal);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayValue(endValue);
        prevValueRef.current = endValue;
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [value, duration]);

  const trendColorClass = trend === 'up'
    ? 'text-emerald-500 transition-colors duration-300'
    : trend === 'down'
      ? 'text-rose-500 transition-colors duration-300'
      : 'transition-colors duration-500';

  return (
    <span className={`inline-block tabular-nums transition-transform ${trendColorClass} ${className}`}>
      {formatCurrency(Math.round(displayValue))}
    </span>
  );
};
