import { describe, expect, test } from 'vitest';
import {
  amountText, basisLine, countLine, outOfScopeLine, undrawnLine, dependencyNote, formatR, formatRShort, metricName, tickText, trendSentence, trendStep,
} from './words';

test('metricName: sentence case inside a sentence, capitals that carry meaning kept', () => {
  expect(metricName('ftp')).toBe('face to path');
  expect(metricName('spinAxis')).toBe('spin axis');
  expect(metricName('launchH')).toBe('launch H');
  expect(metricName('swingH')).toBe('H-plane');
});

test('formatR: two decimals, a sign, a true minus', () => {
  expect(formatR(0.912)).toBe('+0.91');
  expect(formatR(-0.416)).toBe('−0.42');
  expect(formatR(0.001)).toBe('0.00');
  expect(formatR(-0.004)).toBe('0.00');
});

test('tickText: the value with its unit and direction word, no forced decimals', () => {
  expect(tickText('ftp', 2)).toBe('2° R');
  expect(tickText('ftp', -1.5)).toBe('1.5° L');
  expect(tickText('ftp', 0)).toBe('0°');
  expect(tickText('carry', 250)).toBe('250 yd');
  expect(tickText('impactLateral', 0.5)).toBe('0.5 in toe');
});

describe('trendStep', () => {
  test('a power of ten near the spread of the values', () => {
    expect(trendStep([1, 2, 3, 4, 5])).toBe(1);
    expect(trendStep([2000, 2600, 3100, 2400])).toBe(100);
    expect(trendStep([0.1, 0.5, -0.3, 0.2])).toBe(0.1);
  });

  test('1 with no spread or too few values', () => {
    expect(trendStep([5, 5, 5])).toBe(1);
    expect(trendStep([0.1, 0.1, 0.1])).toBe(1);
    expect(trendStep([5])).toBe(1);
    expect(trendStep([])).toBe(1);
  });
});

test('amountText: two significant digits, whole numbers from 100', () => {
  expect(amountText(2.87)).toBe('2.9');
  expect(amountText(0.0342)).toBe('0.034');
  expect(amountText(287.4)).toBe('287');
  expect(amountText(1234.5)).toBe('1,235');
  expect(amountText(-2.87)).toBe('2.9');
  expect(amountText(0)).toBe('0');
});

describe('trendSentence', () => {
  test('directional measurements say which way', () => {
    expect(trendSentence('ftp', 'spinAxis', 2.87, 1)).toBe('Each 1° of face to path further right goes with 2.9° of spin axis further right');
    expect(trendSentence('impactLateral', 'spinAxis', -12.5, 0.1)).toBe(
      'Each 0.1 in of lateral impact further toward the toe goes with 1.3° of spin axis further left');
  });

  test('plain measurements say more or less', () => {
    expect(trendSentence('clubSpeed', 'ballSpeed', 1.42, 1)).toBe('Each 1 mph more club speed goes with 1.4 mph more ball speed');
    expect(trendSentence('spin', 'descentV', 0.0042, 100)).toBe('Each 100 rpm more spin goes with 0.42° more descent angle');
    expect(trendSentence('spin', 'carry', -0.0042, 100)).toBe('Each 100 rpm more spin goes with 0.42 yd less carry');
  });

  test('a unitless measurement has no unit', () => {
    expect(trendSentence('dynamicLoft', 'smash', -0.012, 1)).toBe('Each 1° more dynamic loft goes with 0.012 less smash factor');
  });

  test('a slope that rounds away says so', () => {
    expect(trendSentence('ftp', 'carry', 0.0001, 1)).toBe('Each 1° of face to path further right goes with almost no change in carry');
  });
});

test('dependencyNote: a dependent pair and its reason, else nothing', () => {
  expect(dependencyNote('total', 'carry')).toBe('Dependent pair: total is carry + roll.');
  expect(dependencyNote('ftp', 'clubPath')).toBe(
    'Dependent pair: the launch monitor computes face to path as face to target − club path.');
  expect(dependencyNote('ballSpeed', 'smash')).toBe(
    'Dependent pair: the launch monitor computes smash factor as ball speed ÷ club speed.');
  expect(dependencyNote('ballSpeed', 'clubSpeed')).toBeNull();
  expect(dependencyNote('ftp', 'spinAxis')).toBeNull();
  expect(dependencyNote('ftp', 'ftp')).toBeNull();
});

test('count and basis lines', () => {
  expect(countLine(60, 63)).toBe('60 of 63 shots have both');
  expect(countLine(1, 1)).toBe('1 of 1 shot has both');
  expect(countLine(0, 2)).toBe('0 of 2 shots have both');
  expect(basisLine(0, 60)).toBe('All 60 shots');
  expect(basisLine(0, 1)).toBe('All 1 shot');
  expect(basisLine(6, 60)).toBe('Picked 6 of 60');
});

test('formatRShort: r for a grid cell, no leading zero, a true minus', () => {
  expect(formatRShort(0.914)).toBe('+.91');
  expect(formatRShort(-0.416)).toBe('−.42');
  expect(formatRShort(0.004)).toBe('.00');
  expect(formatRShort(-0.003)).toBe('.00');
  expect(formatRShort(0.999)).toBe('+1');
  expect(formatRShort(-1)).toBe('−1');
});

test('undrawnLine and outOfScopeLine: picked shots the view leaves out', () => {
  expect(undrawnLine(1)).toBe("1 picked shot isn't drawn here");
  expect(undrawnLine(2)).toBe("2 picked shots aren't drawn here");
  expect(outOfScopeLine(1)).toBe("1 picked shot isn't in these shots");
  expect(outOfScopeLine(3)).toBe("3 picked shots aren't in these shots");
});
