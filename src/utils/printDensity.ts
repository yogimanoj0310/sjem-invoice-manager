import { useState, useLayoutEffect, useEffect, useMemo, RefObject } from 'react';

export type PrintDensity = 'spacious' | 'normal' | 'compact';
export type DensityMode = 'auto' | PrintDensity;

export interface DensityCalculationInput {
  itemCount: number;
  items?: Array<{
    description?: string;
    productDescription?: string;
  }>;
  notes?: string;
  terms?: string;
}

/**
 * Predictively scores content volume based on line items, description lengths,
 * line-breaks, and terms/notes text to estimate vertical page load.
 */
export function calculateContentLoadScore(input: DensityCalculationInput): number {
  let score = 0;
  const items = input.items || [];
  const count = Math.max(input.itemCount || 0, items.length);

  for (let i = 0; i < count; i++) {
    const it = items[i];
    score += 1.0; // Base row overhead

    if (it) {
      const desc = it.description || '';
      if (desc.length > 45) {
        score += Math.min(2.0, (desc.length - 45) / 40 * 0.5);
      }

      const pDesc = it.productDescription || '';
      if (pDesc.trim()) {
        const lines = pDesc.split('\n').filter((l) => l.trim().length > 0).length || 1;
        const lengthFactor = pDesc.length / 45 * 0.5;
        score += Math.min(3.5, Math.max(lines * 0.6, lengthFactor));
      }
    }
  }

  // Factor in Notes
  if (input.notes && input.notes.trim()) {
    const notesLen = input.notes.trim().length;
    score += Math.min(2.0, Math.max(0.6, (notesLen / 70) * 0.5));
  }

  // Factor in Terms & Conditions
  if (input.terms && input.terms.trim()) {
    const terms = input.terms.trim();
    const lines = terms.split('\n').filter((l) => l.trim().length > 0).length || 1;
    score += Math.min(3.0, Math.max(lines * 0.4, (terms.length / 100) * 0.4));
  }

  return Math.round(score * 10) / 10;
}

/**
 * Predicts the optimal print density based on content load score.
 * - Spacious: 1 to 3 items, short descriptions (score <= 4.2)
 * - Normal: 4 to 6 items, moderate descriptions (4.3 to 8.2)
 * - Compact: 7+ items, lengthy descriptions, or multi-page (score >= 8.3)
 */
export function predictPrintDensity(input: DensityCalculationInput): PrintDensity {
  const score = calculateContentLoadScore(input);
  if (score <= 4.2) {
    return 'spacious';
  } else if (score <= 8.2) {
    return 'normal';
  } else {
    return 'compact';
  }
}

/**
 * Hook providing content-aware adaptive density and real-time DOM height measurement.
 * Evaluates rendered document height against standard A4 printable budget (~1050px in preview)
 * to automatically downshift or upshift density and prevent accidental page overflow.
 */
export function useAdaptivePrintDensity(
  containerRef: RefObject<HTMLDivElement | null>,
  input: DensityCalculationInput,
  manualMode: DensityMode = 'auto'
) {
  // Initial predictive density (ensures immediate parity on first render / SSR / test)
  const initialDensity = useMemo(() => predictPrintDensity(input), [
    input.itemCount,
    input.items?.length,
    input.notes,
    input.terms,
  ]);

  const [autoDensity, setAutoDensity] = useState<PrintDensity>(initialDensity);
  const [estimatedPages, setEstimatedPages] = useState<number>(1);

  // Sync initial prediction whenever core input changes
  useEffect(() => {
    setAutoDensity(initialDensity);
  }, [initialDensity]);

  // Content-aware DOM measurement
  const measureAndUpdate = () => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    const scrollHeight = el.scrollHeight;

    // Approximate A4 page height budget in standard desktop preview (~1060px at 96 DPI / 280mm usable)
    const a4PageBudgetPx = 1060;

    // Dynamically calculate estimated page count
    const pages = Math.max(1, Math.ceil(scrollHeight / (a4PageBudgetPx + 10)));
    setEstimatedPages(pages);

    // If manual mode is active, user choice takes precedence
    if (manualMode !== 'auto') {
      return;
    }

    // Adaptive threshold check:
    // If spacious mode was predicted, but rendered DOM height exceeds safe single-page threshold (~1020px),
    // downshift to normal mode to keep content on one page.
    if (autoDensity === 'spacious' && scrollHeight > 1020) {
      setAutoDensity('normal');
    } else if (autoDensity === 'normal' && scrollHeight > 1050 && scrollHeight <= 1180) {
      // If normal mode slightly overflows single A4 page, downshift to compact to fit cleanly
      setAutoDensity('compact');
    } else if (autoDensity === 'compact' && scrollHeight < 720) {
      // If compact mode was overly aggressive and content is very short (<720px), upshift
      setAutoDensity('spacious');
    }
  };

  const useIsomorphicLayoutEffect =
    typeof window !== 'undefined' ? useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    measureAndUpdate();
  }, [input.itemCount, input.items, input.notes, input.terms, manualMode]);

  // ResizeObserver for dynamic reactive resizing
  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      measureAndUpdate();
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [containerRef, manualMode]);

  const effectiveDensity: PrintDensity =
    manualMode === 'auto' ? autoDensity : manualMode;

  return {
    density: effectiveDensity,
    autoDensity,
    estimatedPages,
    isAuto: manualMode === 'auto',
  };
}

