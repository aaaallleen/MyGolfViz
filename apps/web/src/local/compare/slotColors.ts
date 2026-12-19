import { COMPARE_A, COMPARE_B, COMPARE_C, COMPARE_D } from '@fsa/visualizations';
import type { Slot } from './compareState';

/** Each slot's colour on the diagrams; the page uses the same values for its slot cards and table. */
export const SLOT_COLORS: Record<Slot, string> = { A: COMPARE_A, B: COMPARE_B, C: COMPARE_C, D: COMPARE_D };
