import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';

/** One cell, already in words and colour: the page decides what it says, the table only lays it out. */
export interface MatrixCellView {
  input: string;
  outcome: string;
  /** The same measurement on both sides: not a pair, so not a button. */
  self: boolean;
  /** r in short form ('+.91'), or '—'. */
  text: string;
  /** The line under r: 'ρ +.88 · 60', or the shot count. */
  sub: string;
  /** The button's name for assistive tech. */
  label: string;
  tooltip: readonly string[];
  /** Background from r; null when there is no r. */
  fill: string | null;
  few: boolean;
  /** A key relationship: marked with a star. */
  key: boolean;
  /** The pair the plot shows now. */
  current: boolean;
}

export interface ProblemMatrixProps {
  /** The id of the element that names the table. */
  titleId: string;
  inputs: readonly { key: string; name: string }[];
  outcomes: readonly { key: string; name: string }[];
  /** Outcome by outcome, one per input: cells[i × inputs + j] is outcome i against input j. */
  cells: readonly MatrixCellView[];
  onOpen(input: string, outcome: string): void;
}

interface Pos { i: number; j: number }

const same = (a: Pos | null, b: Pos) => a !== null && a.i === b.i && a.j === b.j;

/**
 * A problem's matrix as a table: inputs across, outcomes down, one button per pair. One tab stop; arrow keys move
 * between cells (skipping a measurement against itself), Home and End go to the row's ends, Enter or Space opens.
 * The tooltip follows the pointer while it is on a cell, else keyboard focus; Escape hides it until either moves.
 * Positions belong to one set of inputs and outcomes: another set starts afresh.
 */
export function ProblemMatrix({ titleId, inputs, outcomes, cells, onOpen }: ProblemMatrixProps) {
  const cols = inputs.length;
  const rows = outcomes.length;
  const [moved, setMoved] = useState<Pos | null>(null);
  const [hover, setHover] = useState<Pos | null>(null);
  const [focus, setFocus] = useState<Pos | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // Another problem's inputs and outcomes: forget the old positions (set during render, so no stale frame).
  const sig = `${inputs.map((c) => c.key).join(',')}|${outcomes.map((o) => o.key).join(',')}`;
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) {
    setSeen(sig);
    setMoved(null);
    setHover(null);
    setFocus(null);
    setDismissed(false);
  }
  const tip = dismissed ? null : hover ?? focus;

  const at = (i: number, j: number): MatrixCellView | null =>
    i >= 0 && i < rows && j >= 0 && j < cols ? cells[i * cols + j] ?? null : null;
  const isButton = (p: Pos | null): p is Pos => p !== null && at(p.i, p.j) !== null && !at(p.i, p.j)!.self;

  const positions: Pos[] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (isButton({ i, j })) positions.push({ i, j });
  // The cell the keyboard last reached, while it still exists; else the plotted pair; else the first cell.
  const stop = isButton(moved) ? moved : positions.find((p) => at(p.i, p.j)!.current) ?? positions[0] ?? null;

  const step = (from: Pos, di: number, dj: number): Pos | null => {
    for (let i = from.i + di, j = from.j + dj; at(i, j) !== null; i += di, j += dj) {
      if (!at(i, j)!.self) return { i, j };
    }
    return null;
  };
  const rowEnd = (i: number, last: boolean): Pos | null => {
    const inRow = positions.filter((p) => p.i === i);
    return (last ? inRow[inRow.length - 1] : inRow[0]) ?? null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, p: Pos) => {
    let next: Pos | null;
    switch (e.key) {
      case 'ArrowRight': next = step(p, 0, 1); break;
      case 'ArrowLeft': next = step(p, 0, -1); break;
      case 'ArrowDown': next = step(p, 1, 0); break;
      case 'ArrowUp': next = step(p, -1, 0); break;
      case 'Home': next = rowEnd(p.i, false); break;
      case 'End': next = rowEnd(p.i, true); break;
      case 'Escape': setDismissed(true); return;
      default: return;
    }
    e.preventDefault();
    if (next) {
      setMoved(next);
      buttons.current.get(`${next.i}:${next.j}`)?.focus();
    }
  };

  return (
    <table className="explore-matrix__table" aria-labelledby={titleId}>
      <thead>
        <tr>
          <td className="explore-matrix__corner" aria-hidden="true">
            <span>Inputs →</span>
            <span>Outcomes ↓</span>
          </td>
          {inputs.map((c) => <th key={c.key} scope="col">{c.name}</th>)}
        </tr>
      </thead>
      <tbody>
        {outcomes.map((o, i) => (
          <tr key={o.key}>
            <th scope="row">{o.name}</th>
            {inputs.map((c, j) => {
              const cell = at(i, j)!;
              const p = { i, j };
              if (cell.self) {
                return <td key={c.key} className="explore-matrix__cell explore-matrix__cell--self"><span>Same measurement</span></td>;
              }
              const id = `${i}:${j}`;
              return (
                <td key={c.key} className="explore-matrix__cell">
                  <button
                    type="button"
                    ref={(el) => { if (el) buttons.current.set(id, el); else buttons.current.delete(id); }}
                    className="explore-matrix__button"
                    aria-label={cell.label}
                    data-input={cell.input}
                    data-outcome={cell.outcome}
                    data-blank={String(cell.fill === null)}
                    data-few={String(cell.few)}
                    data-key={String(cell.key)}
                    data-current={String(cell.current)}
                    tabIndex={stop !== null && same(stop, p) ? 0 : -1}
                    style={cell.fill ? ({ '--cell-fill': cell.fill } as CSSProperties) : undefined}
                    onClick={() => onOpen(cell.input, cell.outcome)}
                    onKeyDown={(e) => onKeyDown(e, p)}
                    onFocus={() => { setMoved(p); setFocus(p); setDismissed(false); }}
                    onBlur={() => setFocus((f) => (same(f, p) ? null : f))}
                    onMouseEnter={() => { setHover(p); setDismissed(false); }}
                    onMouseLeave={() => setHover((h) => (same(h, p) ? null : h))}
                  >
                    <span className="explore-matrix__r">{cell.text}</span>
                    <span className="explore-matrix__sub">{cell.sub}</span>
                    {cell.key && <span className="explore-matrix__star" aria-hidden="true">★</span>}
                  </button>
                  {same(tip, p) && (
                    <div className="explore-matrix__tip" data-role="tooltip" aria-hidden="true" data-align={j === cols - 1 ? 'end' : undefined}>
                      {cell.tooltip.map((line, k) => <span key={k}>{line}</span>)}
                    </div>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
