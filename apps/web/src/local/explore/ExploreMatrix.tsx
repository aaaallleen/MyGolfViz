import { useId, useMemo, type Dispatch, type SetStateAction } from 'react';
import { correlationMatrix, FEW_SHOTS, finiteValue, MIN_PAIRS, pairsOf, pickShots, strength, type MatrixCell } from '@fsa/analytics';
import { fieldDef, type MeasurementKey } from '@fsa/domain';
import { Button, EmptyState } from '@fsa/ui';
import { rColor } from '@fsa/visualizations';
import { NOT_CAUSATION } from './ExploreNumbers';
import type { ExploreShot, ExploreView } from './exploreView';
import { ProblemMatrix, type MatrixCellView } from './ProblemMatrix';
import { notableOf, problemOf, type Problem } from './problems';
import { basisLine, excludedIncludedLine, formatR, formatRShort, metricName, outOfScopeLine } from './words';

export interface ExploreMatrixProps {
  view: ExploreView;
  /** Every loaded shot, with the exclusion flag in effect. */
  shots: readonly ExploreShot[];
  busy: boolean;
  /** Picked shots, in pick order; the matrix uses those in scope and keeps the rest picked. */
  picked: readonly string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  /** A cell: show the plot of that pair, input on X. */
  onOpen(x: MeasurementKey, y: MeasurementKey): void;
}

const label = (k: MeasurementKey) => fieldDef(k).label;
const shotsWord = (n: number) => `${n} ${n === 1 ? 'shot' : 'shots'}`;

/** Why a cell has no r, for its name, its tooltip and the small line under its dash. */
interface Blank { name: string; tip: string; sub: string }

function blankOf(c: MatrixCell, basis: readonly ExploreShot[]): Blank {
  if (c.n === 0) {
    const has = (k: MeasurementKey) => basis.some((s) => finiteValue(s.m, k) !== null);
    const missing = [c.input, c.outcome].filter((k) => !has(k));
    if (missing.length === 0) return { name: 'no shot has both', tip: 'No shot has both', sub: 'no data' };
    return {
      name: `no shot has ${missing.map(metricName).join(' or ')}`,
      tip: `No shot has ${missing.map(label).join(' or ')}`,
      sub: 'no data',
    };
  }
  if (c.n < MIN_PAIRS) return { name: 'too few shots', tip: `Too few shots for r (${MIN_PAIRS} needed)`, sub: shotsWord(c.n) };
  // 3 or more shots and still no r: one side (or both) has the same value on every shot.
  const pairs = pairsOf(basis, c.input, c.outcome);
  const flatX = pairs.every((p) => p.x === pairs[0]!.x), flatY = pairs.every((p) => p.y === pairs[0]!.y);
  const flat = [...(flatX ? [c.input] : []), ...(flatY ? [c.outcome] : [])];
  if (flat.length === 0) return { name: 'no spread', tip: 'No r: no spread', sub: 'no spread' };
  return {
    name: `every shot has the same ${flat.map(metricName).join(' and ')}`,
    tip: `No r: every shot has the same ${flat.map(label).join(' and ')}`,
    sub: 'no spread',
  };
}

/** One cell in words and colour. "Few" only marks a cell that has an r: under 3 shots it already says "no r". */
function cellView(problem: Problem, c: MatrixCell, view: ExploreView, basis: readonly ExploreShot[]): MatrixCellView {
  const notable = notableOf(problem, c.input, c.outcome);
  const current = (c.input === view.x && c.outcome === view.y) || (c.input === view.y && c.outcome === view.x);
  const few = c.r !== null && c.few;
  const input = label(c.input), outcome = label(c.outcome);
  const blank = c.r === null ? blankOf(c, basis) : null;
  const named = [
    blank ? `no r, ${blank.name}` : `r ${formatR(c.r!)}, ${strength(c.r!)}`,
    ...(c.rho !== null ? [`ρ ${formatR(c.rho)}`] : []),
    shotsWord(c.n),
    ...(few ? ['few shots'] : []),
    ...(notable?.key ? ['key relationship'] : []),
    ...(notable?.purpose ? [notable.purpose] : []),
    ...(current ? ['shown in the plot'] : []),
  ];
  const purpose = notable?.key ? `★ ${notable.purpose ?? 'Key relationship'}` : notable?.purpose ?? null;
  return {
    input: c.input,
    outcome: c.outcome,
    self: c.input === c.outcome,
    text: c.r === null ? '—' : formatRShort(c.r),
    sub: blank ? blank.sub : `ρ ${c.rho === null ? '—' : formatRShort(c.rho)} · ${c.n}`,
    label: `${input} and ${outcome}: ${named.join(', ')}`,
    tooltip: [
      `${input} → ${outcome}`,
      ...(purpose ? [purpose] : []),
      blank ? blank.tip : `r = ${formatR(c.r!)} · ${strength(c.r!)}`,
      ...(c.rho !== null ? [`Spearman ρ = ${formatR(c.rho)}`] : []),
      `${shotsWord(c.n)} ${c.n === 1 ? 'has' : 'have'} both`,
      ...(few ? ['Few shots: read with care'] : []),
      ...(current ? ['Shown in the plot'] : []),
    ],
    fill: c.r === null ? null : rColor(c.r),
    few,
    key: notable?.key ?? false,
    current,
  };
}

export function ExploreMatrix({ view, shots, busy, picked, setPicked, onOpen }: ExploreMatrixProps) {
  const titleId = useId();
  const problem = problemOf(view.problem);
  const scoped = pickShots(shots, view.shots);
  const inScope = new Set(scoped.map((s) => s.id));
  // A picked shot outside the scope (Stock only, excluded) doesn't count here, but stays picked.
  const active = picked.filter((id) => inScope.has(id));
  const pickedSet = new Set(active);
  const outside = picked.length - active.length;
  const basis = active.length > 0 ? scoped.filter((s) => pickedSet.has(s.id)) : scoped;
  const excludedIncluded = view.shots === 'all' ? basis.filter((s) => s.excluded).length : 0;
  // The r and ρ values only change with the problem or the shots they're over.
  const basisKey = basis.map((s) => s.id).join(',');
  const matrix = useMemo(() => correlationMatrix(basis, problem.inputs, problem.outcomes), [problem.id, basisKey]);
  const cells = matrix.map((c) => cellView(problem, c, view, basis));
  const heads = (keys: readonly MeasurementKey[]) => keys.map((k) => ({ key: k, name: label(k) }));

  return (
    <div className={`explore-matrix${busy ? ' explore-body--loading' : ''}`} aria-busy={busy}>
      {/* With nothing picked, the scope bar's line already says which shots the matrix uses. */}
      {(picked.length > 0 || (basis.length > 0 && basis.length < FEW_SHOTS)) && (
        <div className="explore-matrix__head">
          {active.length > 0 && <p className="explore-matrix__basis">{basisLine(active.length, scoped.length)}</p>}
          {outside > 0 && <p className="explore-matrix__outside">{outOfScopeLine(outside)}</p>}
          {basis.length > 0 && basis.length < FEW_SHOTS && <p className="explore-few">Few shots: read with care</p>}
          {picked.length > 0 && <Button onClick={() => setPicked([])}>Clear</Button>}
        </div>
      )}
      <div className="explore-matrix__title">
        <h2 id={titleId}>{problem.label}</h2>
        <p className="explore-matrix__question">{problem.question}</p>
      </div>
      {basis.length === 0 ? (
        <EmptyState title="No shots to compare" body="Try more sessions, or All shots." />
      ) : (
        <>
          <p className="explore-pick__hint">Click a cell to plot that pair.</p>
          <ul className="explore-matrix__legend" aria-label="How to read the matrix">
            <li className="explore-matrix__scale">
              <span>−1</span>
              <span className="explore-matrix__ramp explore-matrix__ramp--neg" style={{ background: `linear-gradient(to right, ${rColor(-1)}, ${rColor(0)})` }} />
              <span>0</span>
              <span className="explore-matrix__ramp explore-matrix__ramp--pos" style={{ background: `linear-gradient(to right, ${rColor(0)}, ${rColor(1)})` }} />
              <span>+1</span>
            </li>
            <li><span className="explore-matrix__swatch explore-matrix__swatch--blank" />No r: under 3 shots, or no spread</li>
            <li><span className="explore-matrix__swatch" style={{ background: rColor(0.8), opacity: 0.45 }} />Fewer than 5 shots</li>
            <li><span className="explore-matrix__star-key" aria-hidden="true">★</span><span>Key relationship</span></li>
          </ul>
          <ProblemMatrix
            key={problem.id}
            titleId={titleId}
            inputs={heads(problem.inputs)}
            outcomes={heads(problem.outcomes)}
            cells={cells}
            onOpen={(input, outcome) => onOpen(input as MeasurementKey, outcome as MeasurementKey)}
          />
          {problem.note && <p className="explore-note explore-matrix__note">{problem.note}</p>}
        </>
      )}
      {excludedIncluded > 0 && <p className="explore-note">{excludedIncludedLine(excludedIncluded)}</p>}
      <p className="explore-note">{NOT_CAUSATION}</p>
    </div>
  );
}
