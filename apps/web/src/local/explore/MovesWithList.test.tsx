import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { DIVERGING_STOPS } from '@fsa/visualizations';
import { MovesWithList, type MovesWithListProps } from './MovesWithList';

const sections: MovesWithListProps['sections'] = [
  {
    title: 'Club and strike',
    rows: [
      { key: 'ftt', n: 60, r: 0.81, few: false },
      { key: 'impactLateral', n: 27, r: -0.34, few: false },
      { key: 'clubSpeed', n: 58, r: 0.17, few: false },
    ],
  },
  { title: 'Ball flight', rows: [{ key: 'curve', n: 60, r: 0.95, few: false }] },
];

function setup(over: Partial<MovesWithListProps> = {}) {
  return render(<MovesWithList y="ftp" basis="All 60 shots" n={60} sections={sections} {...over} />);
}

test('a heading naming Y, the basis, and the two sections in order', () => {
  setup();
  expect(screen.getByRole('heading', { level: 2, name: 'What moves with Face to path' })).toBeInTheDocument();
  expect(screen.getByText('All 60 shots')).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Club and strike', 'Ball flight']);
});

test('rows in the given order with r and n', () => {
  setup();
  const items = within(screen.getAllByRole('list')[0]!).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent('Face to target');
  expect(items[0]).toHaveTextContent('+0.81');
  expect(items[0]).toHaveTextContent('n 60');
  expect(items[1]).toHaveTextContent('Lateral impact');
  expect(items[1]).toHaveTextContent('−0.34');
  expect(items[1]).toHaveTextContent('n 27');
});

test('rows dependent on Y carry the tag; others don\'t', () => {
  setup();
  const items = within(screen.getAllByRole('list')[0]!).getAllByRole('listitem');
  expect(within(items[0]!).getByText('dependent')).toBeInTheDocument();
  expect(within(items[2]!).queryByText('dependent')).not.toBeInTheDocument();
});

test('an empty section says so', () => {
  setup({ sections: [sections[0]!, { title: 'Ball flight', rows: [] }] });
  expect(screen.getByText('None with 3 or more shots here')).toBeInTheDocument();
});

test('few shots below 5', () => {
  const { rerender } = setup({ n: 4, basis: 'Picked 4 of 60' });
  expect(screen.getByText('Few shots: read with care')).toBeInTheDocument();
  rerender(<MovesWithList y="ftp" basis="Picked 5 of 60" n={5} sections={sections} />);
  expect(screen.queryByText('Few shots: read with care')).not.toBeInTheDocument();
});

test('a row over fewer than 5 shots carries a few-shots tag', () => {
  setup({ sections: [{ title: 'Club and strike', rows: [{ key: 'ftt', n: 4, r: 0.81, few: true }, { key: 'clubSpeed', n: 58, r: 0.17, few: false }] }] });
  const [few, many] = within(screen.getAllByRole('list')[0]!).getAllByRole('listitem');
  expect(few).toHaveTextContent('few shots');
  expect(many).not.toHaveTextContent('few shots');
});

test("bars take the diverging scale's pole colours: positive red, negative blue", () => {
  setup();
  const fills = [...document.querySelectorAll<HTMLElement>('.explore-moves__fill')];
  // Face to target +0.81, lateral impact −0.34.
  expect(fills[0]).toHaveStyle({ backgroundColor: DIVERGING_STOPS[2] });
  expect(fills[1]).toHaveStyle({ backgroundColor: DIVERGING_STOPS[0] });
});
