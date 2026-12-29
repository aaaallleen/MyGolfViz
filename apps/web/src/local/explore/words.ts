import { dependencyOf, summarize } from '@fsa/analytics';
import { fieldDef, measurementParts, NUMBER_LOCALE, unitSuffix, type Direction, type MeasurementKey } from '@fsa/domain';

const MINUS = '−';

/** A measurement's name inside a sentence: 'face to path', 'launch H'; a leading capital that is a letter name stays ('H-plane'). */
export function metricName(key: MeasurementKey): string {
  const label = fieldDef(key).label;
  const second = label.charAt(1);
  return second !== '' && second === second.toLowerCase() && second !== second.toUpperCase()
    ? label.charAt(0).toLowerCase() + label.slice(1)
    : label;
}

/** r to two decimals with its sign: '+0.91', '−0.42', and '0.00' for anything that rounds to 0. */
export function formatR(r: number): string {
  const s = Math.abs(r).toFixed(2);
  if (s === '0.00') return s;
  return `${r > 0 ? '+' : MINUS}${s}`;
}

/** r in a grid cell: two decimals without the leading zero ('+.91', '−.42', '.00'), and '+1' or '−1' at the ends. */
export function formatRShort(r: number): string {
  const s = Math.abs(r).toFixed(2);
  if (s === '0.00') return '.00';
  const sign = r > 0 ? '+' : MINUS;
  return s === '1.00' ? `${sign}1` : `${sign}${s.slice(1)}`;
}

/** An axis tick: the value with its unit and direction word, without forced decimals ('2° R', '250 yd'). */
export function tickText(key: MeasurementKey, v: number): string {
  const p = measurementParts(key, v);
  if (!p) return '';
  return `${p.number.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 3 })}${p.suffix}`;
}

/** The X step the trend sentence talks in: a power of ten near the spread of the values (1° of face to path, 100 rpm of spin). */
export function trendStep(xs: readonly number[]): number {
  const { sd, min, max } = summarize(xs);
  // Identical values are no spread, even when their float SD comes out a hair above 0.
  if (sd === null || min === max || !(sd > 0)) return 1;
  return 10 ** Math.floor(Math.log10(sd));
}

/** A positive amount in words: whole numbers from 100, else two significant digits. */
export function amountText(v: number): string {
  const a = Math.abs(v);
  if (a >= 100) return Math.round(a).toLocaleString(NUMBER_LOCALE);
  return Number(a.toPrecision(2)).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 20 });
}

const PHRASE: Record<Exclude<Direction, null>, readonly [string, string]> = {
  LR: ['further right', 'further left'],
  updown: ['further up', 'further down'],
  toeheel: ['further toward the toe', 'further toward the heel'],
  highlow: ['higher', 'lower'],
  aheadbehind: ['further ahead', 'further behind'],
};

/** '1° of face to path further right' or '1 mph more club speed'. */
function amountOf(key: MeasurementKey, amount: number, positive: boolean): string {
  const dir = fieldDef(key).direction;
  const num = `${amountText(amount)}${unitSuffix(key)}`;
  return dir ? `${num} of ${metricName(key)} ${PHRASE[dir][positive ? 0 : 1]}` : `${num} ${positive ? 'more' : 'less'} ${metricName(key)}`;
}

/**
 * The trend line in words: 'Each 1° of face to path further right goes with 2.9° of spin axis further right'.
 * When Y's change rounds away at one decimal past Y's own precision, it says 'almost no change'.
 */
export function trendSentence(x: MeasurementKey, y: MeasurementKey, slope: number, step: number): string {
  const lead = `Each ${amountOf(x, step, true)}`;
  const change = slope * step;
  const places = fieldDef(y).decimals + 1;
  if (Number(Math.abs(change).toFixed(places)) === 0) return `${lead} goes with almost no change in ${metricName(y)}`;
  return `${lead} goes with ${amountOf(y, change, change > 0)}`;
}

/** Why two measurements move together by construction, or null when they don't. */
export function dependencyNote(a: MeasurementKey, b: MeasurementKey): string | null {
  const reason = dependencyOf(a, b);
  return reason === null ? null : `Dependent pair: ${reason}.`;
}

/** The reminder that Shots is All shots: excluded shots count here. */
export function excludedIncludedLine(n: number): string {
  return n === 1
    ? '1 excluded shot is included here · choose Stock shots only to leave it out'
    : `${n} excluded shots are included here · choose Stock shots only to leave them out`;
}

/** '60 of 63 shots have both' */
export function countLine(drawn: number, total: number): string {
  return `${drawn} of ${total} ${total === 1 ? 'shot has' : 'shots have'} both`;
}

/** What the numbers describe: 'All 60 shots', or 'Picked 6 of 60'. */
export function basisLine(picked: number, drawn: number): string {
  return picked > 0 ? `Picked ${picked} of ${drawn}` : `All ${drawn} ${drawn === 1 ? 'shot' : 'shots'}`;
}

/** Picked shots the plot can't draw (missing X or Y, or left out by Stock only): '2 picked shots aren't drawn here'. */
export function undrawnLine(n: number): string {
  return n === 1 ? "1 picked shot isn't drawn here" : `${n} picked shots aren't drawn here`;
}

/** Picked shots outside the matrix's shots (Stock only): '2 picked shots aren't in these shots'. */
export function outOfScopeLine(n: number): string {
  return n === 1 ? "1 picked shot isn't in these shots" : `${n} picked shots aren't in these shots`;
}
