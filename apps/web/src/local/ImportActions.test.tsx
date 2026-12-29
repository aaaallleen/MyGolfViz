import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { join } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { ImportResponse } from './api';

const { commit } = vi.hoisted(() => ({ commit: vi.fn() }));
vi.mock('./useImportCommit', () => ({ useImportCommit: () => ({ commit, busy: false }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
import { useWorkingSet, WorkingSetProvider } from '../state/store';
import { ImportActions } from './ImportDestination';
import { ImportResultPage } from './ImportResultPage';
import { OpenSessionProvider } from './OpenSession';

const FIXTURE = join(__dirname, '../../../../fixtures/flightscope/FlightScope Golf Session Sept 19 2022.csv');
const mkFile = () => new File([new Uint8Array(readFileSync(FIXTURE))], 'x.csv', { type: 'text/csv' });

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
});
beforeEach(() => commit.mockReset());

function Stage() {
  const ws = useWorkingSet();
  return (
    <>
      <button type="button" onClick={() => void ws.addFiles([mkFile()])}>Stage</button>
      <output data-testid="staged">{ws.staged.length}</output>
    </>
  );
}

const renderImport = () =>
  render(
    <MemoryRouter initialEntries={['/import']}>
      <WorkingSetProvider>
        <OpenSessionProvider>
          <Routes>
            <Route path="/import" element={<><Stage /><ImportActions dest={{ newSession: { name: 'Range day', date: '2026-12-28', notes: '', handedness: 'right' }, accept: {} }} shotCount={16} /></>} />
            <Route path="/import/result" element={<ImportResultPage />} />
          </Routes>
        </OpenSessionProvider>
      </WorkingSetProvider>
    </MemoryRouter>,
  );

async function stageOne() {
  await userEvent.click(screen.getByRole('button', { name: 'Stage' }));
  await waitFor(() => expect(screen.getByTestId('staged')).toHaveTextContent('1'));
}

test('nothing imported: the staged files stay, so Back to the files can try again', async () => {
  const response: ImportResponse = {
    session: null,
    results: [{ field: 'file0', name: 'x.csv', status: 'invalid', reason: 'storage_error', warnings: [] }],
  } as unknown as ImportResponse;
  commit.mockResolvedValue(response);
  renderImport();
  await stageOne();
  await userEvent.click(screen.getByRole('button', { name: 'Import files' }));
  expect(await screen.findByRole('heading', { name: 'Nothing was imported' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Back to the files' }));
  expect(screen.getByTestId('staged')).toHaveTextContent('1');
});

test('a file imported: the staged files are cleared, as before', async () => {
  commit.mockResolvedValue({
    session: { id: 's9', name: 'Range day' },
    results: [{ field: 'file0', name: 'x.csv', status: 'imported', shotCount: 16, warnings: [] }],
  } as unknown as ImportResponse);
  renderImport();
  await stageOne();
  await userEvent.click(screen.getByRole('button', { name: 'Import files' }));
  expect(await screen.findByRole('heading', { name: 'Imported into “Range day”' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Load more files' }));
  expect(screen.getByTestId('staged')).toHaveTextContent('0');
});
