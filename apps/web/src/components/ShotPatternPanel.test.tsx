import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { dispersionByClub, type EllipseKind } from '@fsa/analytics';
import type { Shot } from '@fsa/domain';
import { ShotPatternPanel } from './ShotPatternPanel';

const shot = (i: number, lateral: number, carry: number) =>
  ({ id: `s${i}`, club: 'Driver', m: { lateral, carry, total: carry } }) as unknown as Shot;
const shots = [shot(1, 0, 200), shot(2, 5, 210), shot(3, -4, 190), shot(4, 8, 220), shot(5, -9, 180)];

function renderPanel(kind: EllipseKind, onEllipseKind = vi.fn()) {
  const groups = dispersionByClub(shots, 'carry', kind).map((g) => ({ ...g, color: '#123456' }));
  render(
    <ShotPatternPanel shots={shots} groups={groups} mode="carry" onMode={() => {}} ellipseKind={kind} onEllipseKind={onEllipseKind}
      selectedId={null} onSelect={() => {}} highlightClub={null} />,
  );
  return onEllipseKind;
}

describe('ShotPatternPanel ellipse choice', () => {
  test('an Ellipse radio group has 1 SD checked; choosing Every shot reports it', async () => {
    const on = renderPanel('sd1');
    const group = screen.getByRole('group', { name: 'Ellipse' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 SD' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Every shot' }));
    expect(on).toHaveBeenCalledWith('all');
    expect(screen.getByText(/^1σ covariance ellipse per club/)).toBeInTheDocument();
  });

  test('1 SD shows the covariance caption with its expected coverage and the observed count', () => {
    renderPanel('sd1');
    const inside = dispersionByClub(shots, 'carry', 'sd1')[0]!.stats.observedInside;
    expect(screen.getByText(
      `1σ covariance ellipse per club · about 39% expected coverage if shots were bivariate normal · observed: ${inside} of 5 shots inside. Cross: each club's mean landing.`,
    )).toBeInTheDocument();
  });

  test('Every shot shows its own caption with all shots inside', () => {
    renderPanel('all');
    expect(screen.getByText(
      "Every-shot ellipse per club · the 1σ ellipse's shape, enlarged until every shot is inside · observed: 5 of 5 shots inside. Cross: each club's mean landing.",
    )).toBeInTheDocument();
  });
});

test('the distance axis reaches past an every-shot ellipse, not just the dots', () => {
  // Nine drives near 250 yd and one topped at 120 yd: the Every-shot ellipse runs past 300 yd.
  const carries = [245, 248, 250, 252, 255, 247, 251, 253, 249, 120];
  const drives = carries.map((c, i) => shot(i, (i % 5) - 2, c));
  const groups = dispersionByClub(drives, 'carry', 'all').map((g) => ({ ...g, color: '#123456' }));
  const e = groups[0]!.stats.ellipse!;
  expect(e.cy + e.halfY).toBeGreaterThan(300);
  const { container } = render(
    <ShotPatternPanel shots={drives} groups={groups} mode="carry" onMode={() => {}} ellipseKind="all" onEllipseKind={() => {}}
      selectedId={null} onSelect={() => {}} highlightClub={null} />,
  );
  const topView = container.querySelector('.fsa-dispersion')!;
  const ticks = Array.from(topView.querySelectorAll('text[text-anchor="middle"]')).map((t) => Number(t.textContent));
  expect(Math.max(...ticks)).toBeGreaterThanOrEqual(e.cy + e.halfY);
});

describe('ShotPatternPanel caption for clubs with no ellipse', () => {
  const panel = (all: Shot[]) => {
    const groups = dispersionByClub(all, 'carry', 'sd1').map((g) => ({ ...g, color: '#123456' }));
    render(
      <ShotPatternPanel shots={all} groups={groups} mode="carry" onMode={() => {}} ellipseKind="sd1" onEllipseKind={() => {}}
        selectedId={null} onSelect={() => {}} highlightClub={null} />,
    );
  };
  const iron = (i: number, carry: number) => ({ ...shot(100 + i, 0, carry), club: '7 Iron' }) as Shot;
  const caption = () => [...document.querySelectorAll('.panel__note')].map((p) => p.textContent!).find((t) => /ellipse/i.test(t))!;

  test("a club whose 3+ shots lie in a line isn't called a club with fewer than 3 shots", () => {
    panel([...shots, iron(1, 150), iron(2, 155), iron(3, 160), iron(4, 165)]);
    expect(caption()).not.toMatch(/fewer than 3/);
    expect(caption()).toMatch(/Clubs whose shots lie in a line have no ellipse\./);
  });

  test('a club with 2 shots still gets the fewer-than-3 note', () => {
    panel([...shots, iron(1, 150), iron(2, 155)]);
    expect(caption()).toMatch(/Clubs with fewer than 3 shots have no ellipse\./);
    expect(caption()).not.toMatch(/in a line/);
  });

  test('only shots in a line: no "needs 3 shots" message', () => {
    panel([iron(1, 150), iron(2, 155), iron(3, 160)]);
    expect(caption()).not.toMatch(/at least 3/);
    expect(caption()).toMatch(/in a line/);
  });
});
