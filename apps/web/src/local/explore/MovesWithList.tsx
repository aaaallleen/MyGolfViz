import { dependencyOf, FEW_SHOTS, type MovesWithRow } from '@fsa/analytics';
import { fieldDef, type MeasurementKey } from '@fsa/domain';
import { DIVERGING_STOPS } from '@fsa/visualizations';
import { formatR } from './words';

export interface MovesWithListProps {
  y: MeasurementKey;
  /** What the list describes: basisLine(...). */
  basis: string;
  /** Shots the list is over. */
  n: number;
  sections: readonly { title: string; rows: readonly MovesWithRow[] }[];
}

export function MovesWithList({ y, basis, n, sections }: MovesWithListProps) {
  return (
    <section className="explore-moves" aria-label={`What moves with ${fieldDef(y).label}`}>
      <h2>{`What moves with ${fieldDef(y).label}`}</h2>
      <p className="explore-moves__basis">{basis}</p>
      {n < FEW_SHOTS && <p className="explore-few">Few shots: read with care</p>}
      {sections.map((s) => (
        <div key={s.title} className="explore-moves__section">
          <h3>{s.title}</h3>
          {s.rows.length === 0 ? (
            <p className="explore-note">None with 3 or more shots here</p>
          ) : (
            <ol className="explore-moves__list">
              {s.rows.map((row) => (
                <li key={row.key} className="explore-moves__row" data-key={row.key}>
                  <span className="explore-moves__name">
                    {fieldDef(row.key).label}
                    {dependencyOf(row.key, y) !== null && <span className="explore-tag">dependent</span>}
                    {row.few && <span className="explore-tag">few shots</span>}
                  </span>
                  <span className="explore-moves__bar" aria-hidden="true">
                    <span
                      className="explore-moves__fill"
                      style={{ width: `${Math.round(Math.abs(row.r) * 100)}%`, background: row.r < 0 ? DIVERGING_STOPS[0] : DIVERGING_STOPS[2] }}
                    />
                  </span>
                  <span className="explore-moves__r">{formatR(row.r)}</span>
                  <span className="explore-moves__n">{`n ${row.n}`}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
