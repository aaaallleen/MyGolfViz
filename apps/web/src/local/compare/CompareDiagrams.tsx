import { dispersionStats, trajectoryCurve } from '@fsa/analytics';
import type { Handedness, Shot } from '@fsa/domain';
import { DeliveryOverlay, DispersionPlot, patternXMax, TrajectoryPlot } from '@fsa/visualizations';
import { CompareFaceImpact } from './CompareFaceImpact';
import type { Slot } from './compareState';
import { SLOT_COLORS } from './slotColors';

/** What the side view is drawn from; a shot missing any of them has no trajectory data. */
const TRAJECTORY_KEYS = ['carry', 'height', 'launchV', 'descentV'] as const;

/**
 * Every shot overlaid on the side view, the landing top view, the delivery top view and the club face, in slot
 * order. The faces are drawn the way A's session is set (`handedness`).
 */
export function CompareDiagrams({ shots, handedness }: { shots: { slot: Slot; shot: Shot }[]; handedness: Handedness }) {
  // Each shot is keyed by its slot, not its id, so a shot compared with itself still draws twice.
  const slots = shots.map((s) => ({ slot: s.slot, color: SLOT_COLORS[s.slot], shot: { ...s.shot, id: s.slot } }));
  const curves = slots.map((s) => ({ ...s, curve: trajectoryCurve(s.shot) }));
  // One distance axis for every view, wide enough for the longest carry.
  const xMax = patternXMax(Math.max(...slots.map((s) => s.shot.m.carry ?? 0)));
  const noLanding = slots.filter((s) => s.shot.m.lateral === null || s.shot.m.carry === null);
  // Each shot's flight from the tee to its landing dot, bent by its horizontal launch.
  const flightPaths = Object.fromEntries(slots.map((s) => [s.slot, s.shot.m.launchH]));
  const straight = slots.filter((s) => s.shot.m.launchH === null && !noLanding.includes(s));

  return (
    <div className="compare-diagrams">
      <section className="compare-diagram">
        <h2>Side view</h2>
        <TrajectoryPlot
          groups={curves.map((s) => ({ club: s.slot, color: s.color, curves: s.curve ? [s.curve] : [] }))}
          selectedId={null}
          xMax={xMax}
          allOn
          endLabels
        />
        {curves.filter((s) => s.curve === null).map((s) => (
          <p key={s.slot} className="compare-note">
            {TRAJECTORY_KEYS.some((k) => !Number.isFinite(s.shot.m[k]))
              ? `Shot ${s.slot} has no trajectory data`
              : `Shot ${s.slot}'s launch, apex and descent don't make a flight path, so it isn't drawn`}
          </p>
        ))}
      </section>
      <section className="compare-diagram">
        <h2>Ball flight (top view)</h2>
        <DispersionPlot
          mode="carry"
          groups={slots.map((s) => ({ club: s.slot, color: s.color, stats: dispersionStats([s.shot], 'carry') }))}
          xMax={xMax}
          selectedId={null}
          highlightClub={null}
          allOn
          flightPaths={flightPaths}
          labelFor={(id) => `Shot ${id}`}
        />
        <p className="compare-note">Flight paths are illustrative: drawn from launch direction (H-launch) to the reported landing</p>
        {noLanding.map((s) => (
          <p key={s.slot} className="compare-note">{`Shot ${s.slot} has no landing position`}</p>
        ))}
        {straight.map((s) => (
          <p key={s.slot} className="compare-note">{`Shot ${s.slot} has no launch direction, so its path is drawn straight`}</p>
        ))}
      </section>
      <section className="compare-diagram">
        <h2>Delivery (top view)</h2>
        <DeliveryOverlay
          shots={slots.map((s) => ({ id: s.slot, label: `Shot ${s.slot}`, color: s.color, clubPath: s.shot.m.clubPath, ftt: s.shot.m.ftt }))}
        />
      </section>
      <CompareFaceImpact shots={shots} handedness={handedness} />
    </div>
  );
}
