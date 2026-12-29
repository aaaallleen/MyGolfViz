import { clubCategory, formatImpact, type ClubCategory, type Handedness, type Shot } from '@fsa/domain';
import { FaceImpactDiagram } from '@fsa/visualizations';
import { SLOTS, type Slot } from './compareState';
import { SLOT_COLORS } from './slotColors';

type SlotShot = { slot: Slot; shot: Shot };
export interface FaceGroup { category: ClubCategory; shots: SlotShot[] }

const NAME: Record<ClubCategory, string> = { driver: 'Driver', wood: 'Wood', hybrid: 'Hybrid', iron: 'Iron' };
// The API types measurements loosely, so an absent or non-numeric value counts as missing, like a null.
const hasImpact = ({ shot }: SlotShot) => Number.isFinite(shot.m.impactLateral) && Number.isFinite(shot.m.impactVertical);

/**
 * Shots with both impact coordinates, grouped by head type, groups ordered by their earliest slot and shots by slot
 * inside a group, so A is the first mark and drawn on top.
 */
export function faceGroups(shots: SlotShot[]): FaceGroup[] {
  const groups = new Map<ClubCategory, SlotShot[]>();
  for (const s of shots.filter(hasImpact)) {
    const category = clubCategory(s.shot.club);
    groups.set(category, [...(groups.get(category) ?? []), s]);
  }
  const earliest = (g: SlotShot[]) => Math.min(...g.map((s) => SLOTS.indexOf(s.slot)));
  const bySlot = (a: SlotShot, b: SlotShot) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot);
  return [...groups]
    .map(([category, g]) => ({ category, shots: [...g].sort(bySlot) }))
    .sort((x, y) => earliest(x.shots) - earliest(y.shots));
}

/** Where each shot struck the face: one face per head type, every face drawn the way A's session is set. */
export function CompareFaceImpact({ shots, handedness }: { shots: SlotShot[]; handedness: Handedness }) {
  const groups = faceGroups(shots);
  const missing = shots.filter((s) => !hasImpact(s));
  return (
    <section className="compare-diagram compare-face-impact">
      <h2>Face impact</h2>
      {groups.length > 0 && (
        <div className="compare-faces">
          {groups.map((g) => (
            <div key={g.category} className="compare-face">
              {groups.length > 1 && <h3>{`${NAME[g.category]} face`}</h3>}
              <FaceImpactDiagram
                category={g.category}
                handedness={handedness}
                marks={g.shots.map(({ slot, shot }) => ({
                  id: slot, label: `Shot ${slot}`, letter: slot, color: SLOT_COLORS[slot], x: shot.m.impactLateral!, y: shot.m.impactVertical!,
                }))}
              />
              <ul className="compare-readout">
                {g.shots.map(({ slot, shot }) => (
                  <li key={slot}>
                    <span className="compare-readout__swatch" aria-hidden="true" style={{ background: SLOT_COLORS[slot] }} />
                    <span>{`Shot ${slot} ${formatImpact(shot.m.impactLateral, shot.m.impactVertical)}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {missing.map((s) => (
        <p key={s.slot} className="compare-note">{`Shot ${s.slot} has no impact location`}</p>
      ))}
    </section>
  );
}
