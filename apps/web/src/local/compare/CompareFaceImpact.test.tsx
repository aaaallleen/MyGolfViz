import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { MEASUREMENT_KEYS, type Measurements, type Shot } from '@fsa/domain';
import { CompareFaceImpact, faceGroups } from './CompareFaceImpact';
import type { Slot } from './compareState';

// Every measurement missing except the strike, so nothing else can stand in for it.
const s = (slot: Slot, club: string, impactLateral: number | null, impactVertical: number | null): { slot: Slot; shot: Shot } => {
  const m = { ...Object.fromEntries(MEASUREMENT_KEYS.map((k) => [k, null])), impactLateral, impactVertical } as Measurements;
  return { slot, shot: { id: slot, fileId: 'f', sourceRow: 1, shotLabel: '1', club, shotType: null, mode: null, location: null, m, raw: {}, flags: [] } };
};
const markIds = (el: ParentNode = document) => [...el.querySelectorAll('[data-role="impact-mark"]')].map((m) => m.getAttribute('data-shot-id'));

test('same head type: one face, a dot and a readout per shot, no face title', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.65, -0.02), s('B', 'Driver', -0.3, 0.2)]} />);
  expect(screen.getByRole('heading', { name: 'Face impact' })).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  expect(markIds()).toHaveLength(2);
  expect(screen.getByText('Shot A 0.65 in toe · 0.02 in low')).toBeInTheDocument();
  expect(screen.getByText('Shot B 0.30 in heel · 0.20 in high')).toBeInTheDocument();
});

test("different head types: one titled face each, A's first", () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', '7 Iron', 0.1, 0), s('B', 'Driver', 0.4, 0.3), s('C', '6 Iron', -0.2, 0.1)]} />);
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Iron face', 'Driver face']);
  const [iron, driver] = screen.getAllByRole('img');
  expect(iron).toHaveAttribute('data-category', 'iron');
  expect(markIds(iron!)).toEqual(['C', 'A']);
  expect(driver).toHaveAttribute('data-category', 'driver');
  expect(markIds(driver!)).toEqual(['B']);
});

test('a shot missing either coordinate gets a note, no dot, and its head type no face', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.65, -0.02), s('B', '7 Iron', 0.4, null)]} />);
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(markIds()).toEqual(['A']);
  expect(screen.getByText('Shot B has no impact location')).toBeInTheDocument();
  expect(screen.queryByText(/^Shot B .* in /)).toBeNull();
});

test('no shot has impact data: heading and notes only', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', null, null), s('B', 'Driver', null, null)]} />);
  expect(screen.getByRole('heading', { name: 'Face impact' })).toBeInTheDocument();
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('Shot A has no impact location')).toBeInTheDocument();
  expect(screen.getByText('Shot B has no impact location')).toBeInTheDocument();
});

test('the same shot in two slots draws two dots, A on top, with no key clash', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const one = s('A', 'Driver', 0.2, 0.1).shot;
  render(<CompareFaceImpact handedness="right" shots={[{ slot: 'A', shot: one }, { slot: 'B', shot: one }]} />);
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
  expect(markIds()).toEqual(['B', 'A']);
  expect(screen.getByText('Shot A 0.20 in toe · 0.10 in high')).toBeInTheDocument();
  expect(screen.getByText('Shot B 0.20 in toe · 0.10 in high')).toBeInTheDocument();
});

test('left-handed: the face is mirrored, toe on the right', () => {
  const { container } = render(<CompareFaceImpact handedness="left" shots={[s('A', 'Driver', 0.5, 0), s('B', 'Driver', 0.2, 0)]} />);
  const x = (r: string) => Number(container.querySelector(`[data-role="${r}"]`)!.getAttribute('x'));
  expect(x('toe-label')).toBeGreaterThan(x('heel-label'));
  // B struck 0.2 in toward the toe, so its dot sits right of centre on a left-handed face.
  const centre = Number(container.querySelector('[data-role="face-center"]')!.getAttribute('x1'));
  expect(Number(container.querySelector('[data-shot-id="B"] circle')!.getAttribute('cx'))).toBeGreaterThan(centre);
});

test('a wedge and an iron share the iron face', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Wedge', 0.1, 0), s('B', '7 Iron', 0.2, 0)]} />);
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.getByRole('img')).toHaveAttribute('data-category', 'iron');
});

test('each dot and readout swatch uses its slot colour', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.1, 0), s('B', 'Driver', 0.2, 0)]} />);
  const fill = (id: string) => document.querySelector(`[data-role="impact-mark"][data-shot-id="${id}"] circle`)!.getAttribute('fill');
  expect(fill('B')).toBe('#C08CFF');
  expect(fill('A')).not.toBe(fill('B'));
  const swatches = [...document.querySelectorAll<HTMLElement>('.compare-readout__swatch')];
  expect(swatches[1]).toHaveStyle({ backgroundColor: '#C08CFF' });
  expect(swatches[0]).toHaveStyle({ backgroundColor: fill('A')! });
});

test('faceGroups orders groups by earliest slot, and slot order inside', () => {
  const g = faceGroups([s('A', 'Driver', 0, 0), s('B', '7 Iron', 0, 0), s('C', 'Driver', 0, 0), s('D', '7 Iron', null, 0)]);
  expect(g.map((x) => [x.category, x.shots.map((y) => y.slot)])).toEqual([['driver', ['A', 'C']], ['iron', ['B']]]);
});

test("faceGroups sorts a face's shots by slot, so A is drawn on top whatever order they come in", () => {
  const g = faceGroups([s('B', 'Driver', 0.1, 0), s('A', 'Driver', 0.2, 0)]);
  expect(g[0]!.shots.map((x) => x.slot)).toEqual(['A', 'B']);
  render(<CompareFaceImpact handedness="right" shots={[s('B', 'Driver', 0.1, 0), s('A', 'Driver', 0.2, 0)]} />);
  expect(markIds()).toEqual(['B', 'A']);
});

test('faceGroups puts a head type first when its earliest shot is A, even listed later', () => {
  const g = faceGroups([s('B', '7 Iron', 0, 0), s('A', 'Driver', 0, 0)]);
  expect(g.map((x) => x.category)).toEqual(['driver', 'iron']);
});

test('an impact value that is absent or not a number counts as missing, never a dot at NaN', () => {
  const absent = s('B', 'Driver', 0, 0);
  delete (absent.shot.m as Partial<Measurements>).impactLateral;
  const nan = s('C', 'Driver', Number.NaN, 0.1);
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.1, 0), absent, nan]} />);
  expect(markIds()).toEqual(['A']);
  expect(screen.getByText('Shot B has no impact location')).toBeInTheDocument();
  expect(screen.getByText('Shot C has no impact location')).toBeInTheDocument();
});
