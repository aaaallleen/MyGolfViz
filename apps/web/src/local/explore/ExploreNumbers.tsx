import { MIN_PAIRS, strength, type Correlation } from '@fsa/analytics';
import type { MeasurementKey } from '@fsa/domain';
import { dependencyNote, excludedIncludedLine, formatR, trendSentence } from './words';

export interface ExploreNumbersProps {
  x: MeasurementKey;
  y: MeasurementKey;
  /** What the numbers describe: basisLine(...). */
  basis: string;
  corr: Correlation;
  /** Spearman ρ over the same pairs; null when there is no r. */
  rho: number | null;
  /** The X step the trend sentence talks in: trendStep of the basis X values. */
  step: number;
  /** Excluded shots among the basis while Shots is All shots. */
  excludedIncluded: number;
}

export const NOT_CAUSATION = "Correlation is not causation: two measurements moving together doesn't show that one causes the other.";

export function ExploreNumbers({ x, y, basis, corr, rho, step, excludedIncluded }: ExploreNumbersProps) {
  const note = dependencyNote(x, y);
  return (
    <section className="explore-numbers" aria-label="How they move together">
      <p className="explore-numbers__basis">{basis}</p>
      {corr.r !== null && corr.slope !== null ? (
        <>
          <p className="explore-numbers__r">{`r = ${formatR(corr.r)} · ${strength(corr.r)}`}</p>
          {rho !== null && <p className="explore-numbers__rho">{`Spearman ρ = ${formatR(rho)}`}</p>}
          <p className="explore-numbers__trend">{trendSentence(x, y, corr.slope, step)}</p>
        </>
      ) : (
        <p className="explore-numbers__none">
          {corr.n < MIN_PAIRS ? `Too few shots for r or a trend line (${MIN_PAIRS} needed)` : 'No r: one of the two has the same value on every shot'}
        </p>
      )}
      {corr.few && corr.n > 0 && <p className="explore-few">Few shots: read with care</p>}
      {excludedIncluded > 0 && <p className="explore-note">{excludedIncludedLine(excludedIncluded)}</p>}
      <p className="explore-note">{NOT_CAUSATION}</p>
      {note && <p className="explore-note explore-note--definition">{note}</p>}
    </section>
  );
}
