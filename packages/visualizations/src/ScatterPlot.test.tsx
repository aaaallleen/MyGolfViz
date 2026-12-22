import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { idsInBox, ScatterPlot, type ScatterPlotProps, type ScatterPoint } from './ScatterPlot';

const points: ScatterPoint[] = [
  { id: 'b', x: 3, y: 1, color: '#ff0000', label: 'Shot B', tooltip: ['Range · 1 Mar 2026', 'Shot 2'] },
  { id: 'a', x: 1, y: 2, color: '#00ff00', label: 'Shot A', tooltip: ['Range · 1 Mar 2026', 'Shot 1'] },
  { id: 'c', x: 2, y: 3, color: null, label: 'Shot C', tooltip: ['Shot 3'] },
  { id: 'd', x: 4, y: 4, color: '#0000ff', label: 'Shot D', tooltip: ['Shot 4'], excluded: true },
];

function setup(over: Partial<ScatterPlotProps> = {}) {
  const props: ScatterPlotProps = {
    points,
    xTitle: 'Face to path',
    yTitle: 'Spin axis',
    tick: { x: (v) => `${v}°`, y: (v) => `${v}°` },
    picked: [],
    trend: null,
    ariaLabel: 'Face to path against spin axis',
    onToggle: vi.fn(),
    onBrush: vi.fn(),
    onMenu: vi.fn(),
    ...over,
  };
  const view = render(<ScatterPlot {...props} />);
  return { ...view, props };
}

const dot = (container: HTMLElement, id: string) => container.querySelector(`circle[data-shot-id="${id}"]`) as SVGCircleElement;

afterEach(() => {
  vi.useRealTimers();
});

test('one button per shot, named by its label, in a group named by the aria label', () => {
  setup();
  const group = screen.getByRole('group', { name: 'Face to path against spin axis' });
  const buttons = screen.getAllByRole('button');
  expect(buttons).toHaveLength(4);
  expect(group).toContainElement(buttons[0]!);
  const a = screen.getByRole('button', { name: 'Shot A' });
  expect(a).toHaveAttribute('aria-pressed', 'false');
});

test('a shot with no colour value is drawn hollow', () => {
  const { container } = setup();
  const c = dot(container, 'c');
  expect(c).toHaveAttribute('data-hollow', 'true');
  expect(c).toHaveAttribute('fill', 'none');
  expect(dot(container, 'a')).not.toHaveAttribute('data-hollow');
});

test('an excluded shot is marked', () => {
  const { container } = setup();
  expect(dot(container, 'd')).toHaveAttribute('data-excluded', 'true');
  expect(dot(container, 'a')).not.toHaveAttribute('data-excluded');
});

test('picked shots are pressed and the rest fade; nothing fades when nothing is picked', () => {
  const { container, rerender, props } = setup();
  for (const id of ['a', 'b', 'c', 'd']) expect(dot(container, id)).not.toHaveAttribute('fill-opacity', '0.25');
  rerender(<ScatterPlot {...props} picked={['b']} />);
  expect(dot(container, 'b')).toHaveAttribute('aria-pressed', 'true');
  expect(dot(container, 'b')).toHaveAttribute('data-picked', 'true');
  expect(dot(container, 'b')).not.toHaveAttribute('fill-opacity', '0.25');
  expect(dot(container, 'a')).toHaveAttribute('data-picked', 'false');
  expect(dot(container, 'a')).toHaveAttribute('fill-opacity', '0.25');
});

test('the trend line is drawn only when given', () => {
  const { container, rerender, props } = setup();
  expect(container.querySelector('[data-role="trend"]')).toBeNull();
  rerender(<ScatterPlot {...props} trend={{ slope: 1, intercept: 0, from: 1, to: 4 }} />);
  expect(container.querySelectorAll('[data-role="trend"]')).toHaveLength(1);
});

test('clicking a dot toggles it', async () => {
  const { props } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Shot B' }));
  expect(props.onToggle).toHaveBeenCalledWith('b');
});

test('keyboard: Tab enters at the leftmost dot, arrows move by x, Enter toggles, Shift+F10 opens the menu', async () => {
  const { props } = setup();
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Shot A' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  const c = screen.getByRole('button', { name: 'Shot C' });
  expect(c).toHaveFocus();
  await user.keyboard('{End}');
  expect(screen.getByRole('button', { name: 'Shot D' })).toHaveFocus();
  await user.keyboard('{Home}');
  expect(screen.getByRole('button', { name: 'Shot A' })).toHaveFocus();
  await user.keyboard('{ArrowRight}{Enter}');
  expect(props.onToggle).toHaveBeenCalledTimes(1);
  expect(props.onToggle).toHaveBeenCalledWith('c');
  await user.keyboard(' ');
  expect(props.onToggle).toHaveBeenCalledTimes(2);
  await user.keyboard('{Shift>}{F10}{/Shift}');
  expect(props.onMenu).toHaveBeenCalledWith('c', c);
});

test('right-click opens the menu at the pointer and keeps the browser menu away', () => {
  const { container, props } = setup();
  const notCancelled = fireEvent.contextMenu(dot(container, 'a'), { clientX: 40, clientY: 50 });
  expect(notCancelled).toBe(false);
  expect(props.onMenu).toHaveBeenCalledWith('a', { x: 40, y: 50 });
});

test('a long press on touch opens the menu, and the click that follows does not toggle', () => {
  vi.useFakeTimers();
  const { container, props } = setup();
  const a = dot(container, 'a');
  fireEvent.pointerDown(a, { pointerType: 'touch', clientX: 10, clientY: 10, pointerId: 1 });
  act(() => { vi.advanceTimersByTime(500); });
  expect(props.onMenu).toHaveBeenCalledWith('a', { x: 10, y: 10 });
  fireEvent.pointerUp(a, { pointerType: 'touch', clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.click(a);
  expect(props.onToggle).not.toHaveBeenCalled();
});

test('focus shows the tooltip lines; blur hides them', () => {
  const { container } = setup();
  const a = dot(container, 'a');
  act(() => { a.focus(); });
  const tip = container.querySelector('[data-role="tooltip"]')!;
  expect(tip).toHaveTextContent('Range · 1 Mar 2026');
  expect(tip).toHaveTextContent('Shot 1');
  act(() => { a.blur(); });
  expect(container.querySelector('[data-role="tooltip"]')).toBeNull();
});

test('renders no points, and one point, without NaN', () => {
  const none = setup({ points: [] });
  expect(none.container.innerHTML).not.toContain('NaN');
  none.unmount();
  const one = setup({ points: [points[0]!], trend: null });
  expect(one.container.innerHTML).not.toContain('NaN');
  expect(one.container.querySelectorAll('circle[data-shot-id]')).toHaveLength(1);
});

test('idsInBox: the shots inside, left to right, whichever way the box was drawn', () => {
  expect(idsInBox(points, { x0: 0.5, x1: 3.5, y0: 0.5, y1: 3.5 })).toEqual(['a', 'c', 'b']);
  expect(idsInBox(points, { x0: 3.5, x1: 0.5, y0: 3.5, y1: 0.5 })).toEqual(['a', 'c', 'b']);
  expect(idsInBox(points, { x0: 1.5, x1: 2.5, y0: 0, y1: 10 })).toEqual(['c']);
  expect(idsInBox(points, { x0: 5, x1: 6, y0: 0, y1: 10 })).toEqual([]);
});

/** Feeds picks back like the Explore page does. */
function Picking() {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <ScatterPlot points={points} xTitle="X" yTitle="Y" tick={{ x: String, y: String }} picked={picked} trend={null} ariaLabel="Plot"
      onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((q) => q !== id) : [...p, id]))}
      onBrush={() => {}} onMenu={() => {}} />
  );
}

test('picking from the keyboard keeps focus on the dot and the dots in place', async () => {
  const { container } = render(<Picking />);
  const order = () => [...container.querySelectorAll('circle[role="button"]')].map((c) => c.getAttribute('data-shot-id'));
  const before = order();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{Enter}');
  const a = screen.getByRole('button', { name: 'Shot A' });
  expect(a).toHaveAttribute('aria-pressed', 'true');
  expect(a).toHaveFocus();
  expect(order()).toEqual(before);
  await user.keyboard('{ArrowRight}{Enter}');
  expect(screen.getByRole('button', { name: 'Shot C' })).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Shot C' })).toHaveAttribute('aria-pressed', 'true');
  expect(order()).toEqual(before);
});

test('picked dots are drawn again on top, hidden from assistive tech', () => {
  const { container } = setup({ picked: ['a'] });
  const layer = container.querySelector('[data-role="picked-layer"]')!;
  expect(layer).toHaveAttribute('aria-hidden', 'true');
  expect(layer.querySelectorAll('circle')).toHaveLength(1);
  expect(layer.querySelector('circle')).not.toHaveAttribute('data-shot-id');
  // The layer comes after every dot, so a picked dot is never hidden under another.
  const all = [...container.querySelectorAll('circle')];
  expect(all.indexOf(layer.querySelector('circle')!)).toBeGreaterThan(all.indexOf(dot(container, 'd')));
});

test("clicking a picked dot's top copy toggles that dot", async () => {
  const { container, props } = setup({ picked: ['a'] });
  await userEvent.click(container.querySelector('[data-role="picked-layer"] circle')!);
  expect(props.onToggle).toHaveBeenCalledWith('a');
});
