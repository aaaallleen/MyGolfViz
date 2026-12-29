import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Correlation } from '@fsa/analytics';
import { ExploreNumbers, type ExploreNumbersProps } from './ExploreNumbers';

const strong: Correlation = { n: 60, r: 0.912, slope: 2.87, intercept: 0.4, few: false };
const NOT_CAUSE = "Correlation is not causation: two measurements moving together doesn't show that one causes the other.";

function setup(over: Partial<ExploreNumbersProps> = {}) {
  return render(<ExploreNumbers x="ftp" y="spinAxis" basis="All 60 shots" corr={strong} rho={0.884} step={1} excludedIncluded={0} {...over} />);
}

test('the basis, r with its strength, the trend in words and the causation note', () => {
  setup();
  expect(screen.getByText('All 60 shots')).toBeInTheDocument();
  expect(screen.getByText('r = +0.91 · strong')).toBeInTheDocument();
  expect(screen.getByText('Spearman ρ = +0.88')).toBeInTheDocument();
  expect(screen.getByText('Each 1° of face to path further right goes with 2.9° of spin axis further right')).toBeInTheDocument();
  expect(screen.getByText(NOT_CAUSE)).toBeInTheDocument();
  expect(screen.queryByText(/Few shots/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Dependent pair/)).not.toBeInTheDocument();
  expect(screen.queryByText(/excluded/)).not.toBeInTheDocument();
});

test('a negative, weak r', () => {
  setup({ corr: { n: 40, r: -0.25, slope: -1, intercept: 0, few: false } });
  expect(screen.getByText('r = −0.25 · weak')).toBeInTheDocument();
});

test('under 3 shots: no r or trend, and the few-shots warning', () => {
  setup({ basis: 'Picked 2 of 60', corr: { n: 2, r: null, slope: null, intercept: null, few: true }, rho: null });
  expect(screen.getByText('Too few shots for r or a trend line (3 needed)')).toBeInTheDocument();
  expect(screen.queryByText(/Spearman/)).not.toBeInTheDocument();
  expect(screen.getByText('Few shots: read with care')).toBeInTheDocument();
  expect(screen.queryByText(/^r = /)).not.toBeInTheDocument();
  expect(screen.queryByText(/^Each /)).not.toBeInTheDocument();
  expect(screen.getByText(NOT_CAUSE)).toBeInTheDocument();
});

test('no spread: says so instead of an r', () => {
  setup({ corr: { n: 8, r: null, slope: null, intercept: null, few: false } });
  expect(screen.getByText('No r: one of the two has the same value on every shot')).toBeInTheDocument();
  expect(screen.queryByText('Few shots: read with care')).not.toBeInTheDocument();
});

test('few shots with an r', () => {
  setup({ corr: { ...strong, n: 4, few: true } });
  expect(screen.getByText('r = +0.91 · strong')).toBeInTheDocument();
  expect(screen.getByText('Few shots: read with care')).toBeInTheDocument();
});

test('the dependent-pair note for measurements computed from each other', () => {
  setup({ x: 'clubPath', y: 'ftp' });
  expect(screen.getByText('Dependent pair: the launch monitor computes face to path as face to target − club path.')).toBeInTheDocument();
});

test('excluded shots counted while Shots is All', () => {
  const { rerender } = setup({ excludedIncluded: 1 });
  expect(screen.getByText('1 excluded shot is included here · choose Stock shots only to leave it out')).toBeInTheDocument();
  rerender(<ExploreNumbers x="ftp" y="spinAxis" basis="All 60 shots" corr={strong} rho={0.884} step={1} excludedIncluded={3} />);
  expect(screen.getByText('3 excluded shots are included here · choose Stock shots only to leave them out')).toBeInTheDocument();
});
