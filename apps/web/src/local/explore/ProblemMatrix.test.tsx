import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ProblemMatrix, type MatrixCellView, type ProblemMatrixProps } from './ProblemMatrix';

const head = (keys: string[]) => keys.map((k) => ({ key: k, name: k.toUpperCase() }));

function cell(input: string, outcome: string, over: Partial<MatrixCellView> = {}): MatrixCellView {
  return {
    input, outcome, self: false, text: '+.50', sub: 'ρ +.40 · 9', label: `${input} and ${outcome}`,
    tooltip: [`${input} → ${outcome}`, 'r = +0.50 · moderate'], fill: '#333333', few: false, key: false, current: false, ...over,
  };
}

/** Outcome-major cells for every input × outcome; `self` marks a measurement against itself. */
function cellsFor(inputs: string[], outcomes: string[], over: (i: string, o: string) => Partial<MatrixCellView> = () => ({})) {
  return outcomes.flatMap((o) => inputs.map((i) => cell(i, o, { self: i === o, ...over(i, o) })));
}

function setup(props: Partial<ProblemMatrixProps> = {}) {
  const onOpen = vi.fn();
  const inputs = ['a', 'b', 'c'], outcomes = ['x', 'y'];
  const view = render(
    <>
      <h2 id="t">Direction</h2>
      <ProblemMatrix titleId="t" inputs={head(inputs)} outcomes={head(outcomes)} cells={cellsFor(inputs, outcomes)} onOpen={onOpen} {...props} />
    </>,
  );
  return { onOpen, ...view };
}

const table = () => screen.getByRole('table', { name: 'Direction' });
const btn = (name: string) => within(table()).getByRole('button', { name });
const tabStops = () => within(table()).getAllByRole('button').filter((b) => b.tabIndex === 0);

describe('ProblemMatrix', () => {
  test('a table named by its title: inputs across, outcomes down', () => {
    setup();
    expect(within(table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['A', 'B', 'C']);
    expect(within(table()).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['X', 'Y']);
  });

  test('one button per cell, named by its label, showing r, the ρ line and the key mark', () => {
    const inputs = ['a', 'b', 'c'], outcomes = ['x', 'y'];
    setup({ cells: cellsFor(inputs, outcomes, (i, o) => (i === 'b' && o === 'x' ? { key: true, text: '+.91', sub: 'ρ +.88 · 60' } : {})) });
    expect(within(table()).getAllByRole('button')).toHaveLength(6);
    const b = btn('b and x');
    expect(b).toHaveTextContent('+.91');
    expect(b).toHaveTextContent('ρ +.88 · 60');
    expect(b).toHaveTextContent('★');
    expect(b).toHaveAttribute('data-key', 'true');
    expect(btn('a and x')).not.toHaveTextContent('★');
  });

  test('blank, few and current cells are marked', () => {
    const inputs = ['a', 'b', 'c'], outcomes = ['x', 'y'];
    setup({
      cells: cellsFor(inputs, outcomes, (i, o) =>
        i === 'a' && o === 'x' ? { fill: null } : i === 'b' && o === 'x' ? { few: true } : i === 'c' && o === 'y' ? { current: true } : {}),
    });
    expect(btn('a and x')).toHaveAttribute('data-blank', 'true');
    expect(btn('b and x')).toHaveAttribute('data-few', 'true');
    expect(btn('c and y')).toHaveAttribute('data-current', 'true');
    expect(btn('c and x')).toHaveAttribute('data-blank', 'false');
  });

  test('a measurement against itself is not a button and says so', () => {
    const inputs = ['a', 'x'], outcomes = ['x', 'y'];
    setup({ inputs: head(inputs), outcomes: head(outcomes), cells: cellsFor(inputs, outcomes) });
    expect(within(table()).getAllByRole('button')).toHaveLength(3);
    expect(within(table()).getByText('Same measurement')).toBeInTheDocument();
    expect(within(table()).queryByRole('button', { name: 'x and x' })).not.toBeInTheDocument();
  });

  test('a click opens the pair: input, then outcome', async () => {
    const { onOpen } = setup();
    await userEvent.click(btn('b and y'));
    expect(onOpen).toHaveBeenCalledWith('b', 'y');
  });

  test('one tab stop: the current cell, else the first', () => {
    const inputs = ['a', 'b', 'c'], outcomes = ['x', 'y'];
    const { unmount } = setup();
    expect(tabStops()).toEqual([btn('a and x')]);
    unmount();
    setup({ cells: cellsFor(inputs, outcomes, (i, o) => (i === 'c' && o === 'y' ? { current: true } : {})) });
    expect(tabStops()).toEqual([btn('c and y')]);
  });

  test('arrow keys move between cells and stop at the edges; the tab stop follows', () => {
    setup();
    btn('a and x').focus();
    fireEvent.keyDown(btn('a and x'), { key: 'ArrowLeft' });
    expect(btn('a and x')).toHaveFocus();
    fireEvent.keyDown(btn('a and x'), { key: 'ArrowUp' });
    expect(btn('a and x')).toHaveFocus();
    fireEvent.keyDown(btn('a and x'), { key: 'ArrowRight' });
    expect(btn('b and x')).toHaveFocus();
    fireEvent.keyDown(btn('b and x'), { key: 'ArrowDown' });
    expect(btn('b and y')).toHaveFocus();
    fireEvent.keyDown(btn('b and y'), { key: 'ArrowDown' });
    expect(btn('b and y')).toHaveFocus();
    fireEvent.keyDown(btn('b and y'), { key: 'ArrowRight' });
    fireEvent.keyDown(btn('c and y'), { key: 'ArrowRight' });
    expect(btn('c and y')).toHaveFocus();
    fireEvent.keyDown(btn('c and y'), { key: 'ArrowUp' });
    expect(btn('c and x')).toHaveFocus();
    expect(tabStops()).toEqual([btn('c and x')]);
  });

  test('Home and End go to the ends of the row', () => {
    setup();
    btn('b and y').focus();
    fireEvent.keyDown(btn('b and y'), { key: 'Home' });
    expect(btn('a and y')).toHaveFocus();
    fireEvent.keyDown(btn('a and y'), { key: 'End' });
    expect(btn('c and y')).toHaveFocus();
  });

  test('focus never lands on the self cell: it is skipped, or the move stays put', () => {
    // Trajectory's layout: spin is the last input and the first outcome.
    const inputs = ['p', 'q', 'r', 's', 'spin'], outcomes = ['spin', 'h', 'd'];
    setup({ inputs: head(inputs), outcomes: head(outcomes), cells: cellsFor(inputs, outcomes) });
    btn('s and spin').focus();
    fireEvent.keyDown(btn('s and spin'), { key: 'ArrowRight' });
    expect(btn('s and spin')).toHaveFocus();
    fireEvent.keyDown(btn('s and spin'), { key: 'End' });
    expect(btn('s and spin')).toHaveFocus();
    btn('spin and h').focus();
    fireEvent.keyDown(btn('spin and h'), { key: 'ArrowUp' });
    expect(btn('spin and h')).toHaveFocus();
  });

  test('a move across the self cell skips it', () => {
    // The self cell sits mid-row: a, x, c across; x, y down.
    const inputs = ['a', 'x', 'c'], outcomes = ['x', 'y'];
    setup({ inputs: head(inputs), outcomes: head(outcomes), cells: cellsFor(inputs, outcomes) });
    btn('a and x').focus();
    fireEvent.keyDown(btn('a and x'), { key: 'ArrowRight' });
    expect(btn('c and x')).toHaveFocus();
  });

  test('focus shows the tooltip lines; blur hides them; so do hover and leaving', () => {
    setup();
    const tip = () => document.querySelector('[data-role="tooltip"]');
    expect(tip()).toBeNull();
    fireEvent.focus(btn('b and x'));
    expect(tip()).toHaveTextContent('b → x');
    expect(tip()).toHaveTextContent('r = +0.50 · moderate');
    expect(tip()).toHaveAttribute('aria-hidden', 'true');
    fireEvent.blur(btn('b and x'));
    expect(tip()).toBeNull();
    fireEvent.mouseEnter(btn('c and y'));
    expect(tip()).toHaveTextContent('c → y');
    fireEvent.mouseLeave(btn('c and y'));
    expect(tip()).toBeNull();
  });

  test('new, smaller cells after moving focus still leave exactly one tab stop on a real cell', () => {
    const { rerender, onOpen } = setup();
    btn('c and y').focus();
    fireEvent.keyDown(btn('c and y'), { key: 'ArrowUp' });
    const inputs = ['m'], outcomes = ['n'];
    rerender(
      <>
        <h2 id="t">Direction</h2>
        <ProblemMatrix titleId="t" inputs={head(inputs)} outcomes={head(outcomes)} cells={cellsFor(inputs, outcomes)} onOpen={onOpen} />
      </>,
    );
    expect(tabStops()).toEqual([btn('m and n')]);
  });
});

describe('the tooltip', () => {
  const tips = () => [...document.querySelectorAll('[data-role="tooltip"]')];

  test("hover wins while the pointer is on a cell; leaving brings back the focused cell's tooltip", () => {
    setup();
    fireEvent.focus(btn('a and x'));
    expect(tips()).toHaveLength(1);
    expect(tips()[0]).toHaveTextContent('a → x');
    fireEvent.mouseEnter(btn('b and y'));
    expect(tips()).toHaveLength(1);
    expect(tips()[0]).toHaveTextContent('b → y');
    fireEvent.mouseLeave(btn('b and y'));
    expect(tips()).toHaveLength(1);
    expect(tips()[0]).toHaveTextContent('a → x');
  });

  test('Escape hides the tooltip until focus moves', () => {
    setup();
    const a = btn('a and x');
    fireEvent.focus(a);
    expect(tips()).toHaveLength(1);
    fireEvent.keyDown(a, { key: 'Escape' });
    expect(tips()).toHaveLength(0);
    fireEvent.keyDown(a, { key: 'ArrowRight' });
    expect(tips()).toHaveLength(1);
    expect(tips()[0]).toHaveTextContent('b → x');
  });

  test("the last column's tooltip is aligned to the end of its cell, so it stays on screen", () => {
    setup();
    fireEvent.mouseEnter(btn('c and x'));
    expect(tips()[0]).toHaveAttribute('data-align', 'end');
    fireEvent.mouseLeave(btn('c and x'));
    fireEvent.mouseEnter(btn('b and x'));
    expect(tips()[0]).not.toHaveAttribute('data-align');
  });
});

test('another set of inputs and outcomes starts the keyboard afresh, even without a new key', () => {
  const { rerender, onOpen } = setup();
  const a = btn('a and x');
  a.focus();
  fireEvent.keyDown(a, { key: 'End' });
  expect(tabStops()).toEqual([btn('c and x')]);
  const inputs = ['p', 'q', 'r'], outcomes = ['x', 'y'];
  rerender(
    <>
      <h2 id="t">Direction</h2>
      <ProblemMatrix titleId="t" inputs={head(inputs)} outcomes={head(outcomes)}
        cells={cellsFor(inputs, outcomes, (i, o) => (i === 'p' && o === 'y' ? { current: true } : {}))} onOpen={onOpen} />
    </>,
  );
  expect(tabStops()).toEqual([btn('p and y')]);
});
