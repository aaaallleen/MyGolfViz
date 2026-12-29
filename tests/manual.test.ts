// Keeps the user manual (docs/manual.md) in step with itself and with the app: links and images resolve,
// the agreed sections exist, and later checks tie its content to the code.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEPENDENT_PAIRS, strength } from '@fsa/analytics';
import { FIELD_DEFS, fieldDef, measurementParts, unitSuffix } from '@fsa/domain';
import { LOCAL_NAV, PUBLIC_NAV } from '../apps/web/src/mode';

const ROOT = resolve(__dirname, '..');
const MANUAL_PATH = join(ROOT, 'docs', 'manual.md');
const MANUAL = readFileSync(MANUAL_PATH, 'utf8');

/** The text with fenced code blocks blanked out, so headings and links inside them don't count. */
function prose(text: string): string {
  let fenced = false;
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        return '';
      }
      return fenced ? '' : line;
    })
    .join('\n');
}

function heading(line: string): { level: number; title: string } | null {
  const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
  return m?.[1] && m[2] ? { level: m[1].length, title: m[2] } : null;
}

/** The body after the heading `title` at `level`, up to the next heading of the same or a higher level. '' if missing. */
function section(level: 2 | 3 | 4, title: string, within: string = MANUAL): string {
  const lines = prose(within).split('\n');
  const start = lines.findIndex((l) => {
    const h = heading(l);
    return h?.level === level && h.title === title;
  });
  if (start < 0) return '';
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const h = heading(line);
    if (h && h.level <= level) break;
    body.push(line);
  }
  return body.join('\n');
}

/** Every heading of `level` inside `within`, with its body. */
function subsections(level: 3 | 4, within: string): { title: string; body: string }[] {
  const out: { title: string; body: string[] }[] = [];
  let current: { title: string; body: string[] } | null = null;
  for (const line of prose(within).split('\n')) {
    const h = heading(line);
    if (h && h.level === level) {
      current = { title: h.title, body: [] };
      out.push(current);
    } else if (h && h.level < level) {
      current = null;
    } else if (current) {
      current.body.push(line);
    }
  }
  return out.map((s) => ({ title: s.title, body: s.body.join('\n') }));
}

function h2s(text: string): string[] {
  return prose(text)
    .split('\n')
    .map(heading)
    .filter((h): h is { level: number; title: string } => h?.level === 2)
    .map((h) => h.title);
}

function firstLine(body: string): string {
  return body.split('\n').find((l) => l.trim() !== '')?.trim() ?? '';
}

/** GitHub's heading anchor: lowercase, keep letters, marks, digits, _, spaces and hyphens, spaces become hyphens. */
function githubSlug(title: string): string {
  return title
    .replace(/[`*]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

function anchors(text: string): Set<string> {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const line of prose(text).split('\n')) {
    const h = heading(line);
    if (!h) continue;
    const slug = githubSlug(h.title);
    const n = seen.get(slug) ?? 0;
    seen.set(slug, n + 1);
    out.add(n === 0 ? slug : `${slug}-${n}`);
  }
  return out;
}

/** Link and image targets: [text](target) and ![alt](target "title"). */
function targets(text: string): string[] {
  return [...prose(text).matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1] ?? '');
}

function missingTargets(text: string): string[] {
  return targets(text)
    .filter((t) => !/^(https?:|mailto:|#)/.test(t))
    .filter((t) => !existsSync(resolve(dirname(MANUAL_PATH), decodeURIComponent(t.split('#')[0] ?? ''))));
}

/** #anchors that match no heading: in the manual itself, or in another Markdown file it links into. */
function brokenAnchors(text: string): string[] {
  const known = anchors(text);
  return targets(text)
    .filter((t) => /^#|\.md#/.test(t))
    .filter((t) => {
      const [file = '', frag = ''] = t.split('#');
      const path = resolve(dirname(MANUAL_PATH), decodeURIComponent(file));
      const there = file === '' ? known : existsSync(path) ? anchors(readFileSync(path, 'utf8')) : new Set<string>();
      return !there.has(decodeURIComponent(frag));
    });
}

/** True when a table row names the pair as "A and B". */
function explainsPair(text: string, a: string, b: string): boolean {
  return text.split('\n').some((line) => line.startsWith(`| ${a} and ${b} |`));
}

/** Whitespace collapsed, so a phrase can be found across the manual's line wraps. */
function flat(text: string): string {
  return text.replace(/\s+/g, ' ');
}

const source = (path: string) => readFileSync(join(ROOT, path), 'utf8');

describe('manual helpers', () => {
  const sample = ['# T', '## A', 'a body', '### A1', 'a1 body', '#### deep', 'deep body', '### A2', 'a2', '## B', 'b'].join('\n');

  test('section stops at the next heading of the same or a higher level', () => {
    expect(section(2, 'A', sample)).toBe(['a body', '### A1', 'a1 body', '#### deep', 'deep body', '### A2', 'a2'].join('\n'));
    expect(section(3, 'A1', sample)).toBe(['a1 body', '#### deep', 'deep body'].join('\n'));
    expect(section(3, 'Missing', sample)).toBe('');
  });

  test('subsections keeps deeper headings in their parent body', () => {
    expect(subsections(3, section(2, 'A', sample))).toEqual([
      { title: 'A1', body: ['a1 body', '#### deep', 'deep body'].join('\n') },
      { title: 'A2', body: 'a2' },
    ]);
  });

  test('headings inside code fences are ignored', () => {
    expect(h2s(['## Real', '```', '## Not a heading', '```'].join('\n'))).toEqual(['Real']);
  });

  test('firstLine skips blank lines', () => {
    expect(firstLine('\n\n  **Unit:** mph\nmore')).toBe('**Unit:** mph');
  });

  test('githubSlug follows GitHub anchors', () => {
    expect(githubSlug("The app's own numbers")).toBe('the-apps-own-numbers');
    expect(githubSlug('r and ρ')).toBe('r-and-ρ');
    expect(githubSlug('Edit shots, Exclude and Stock only')).toBe('edit-shots-exclude-and-stock-only');
  });

  test('an anchor into another Markdown file must match a heading there', () => {
    expect(brokenAnchors('[a](../README.md#no-such-heading) [b](../README.md#mac-app)')).toEqual(['../README.md#no-such-heading']);
  });

  test('a dependent pair is explained only by a row that names both, in order', () => {
    const table = ['| Pair | Why |', '|---|---|', '| Carry and Total | x |', '| Roll and Spin | y |'].join('\n');
    expect(explainsPair(table, 'Carry', 'Total')).toBe(true);
    expect(explainsPair(table, 'Roll', 'Total')).toBe(false);
  });

  test('a repeated heading gets a numbered anchor', () => {
    expect([...anchors('## Club\n### Club')]).toEqual(['club', 'club-1']);
  });
});

describe('manual links', () => {
  test('every relative link and image in the manual points to a file that exists', () => {
    expect(missingTargets(MANUAL)).toEqual([]);
  });

  test('every #anchor in the manual matches a heading', () => {
    expect(brokenAnchors(MANUAL)).toEqual([]);
  });

  test('the manual has the agreed top-level sections in order', () => {
    expect(h2s(MANUAL)).toEqual([
      'Contents',
      'Two versions',
      'Getting started',
      'The screens',
      'The metrics',
      "The app's own numbers",
      'Reading your numbers',
      'Your data',
      'Limits',
    ]);
  });
});

/** The pages the nav opens, by their nav label. The import page is covered by Getting started. */
function navScreenNames(): string[] {
  const labels = [...PUBLIC_NAV, ...LOCAL_NAV]
    .map((item) => item.label.replace(' / Get Local Version', ''))
    .filter((label) => label !== 'Load Session CSV');
  return [...new Set(labels)];
}

describe('manual: the screens', () => {
  const screens = () => subsections(3, section(2, 'The screens'));

  test('the nav pages are the ones the manual expects', () => {
    expect(navScreenNames().sort()).toEqual(
      ['Compare', 'Explore', 'Gapping', 'Help', 'Overview', 'Progression', 'Sessions', 'Shot Inspector'].sort(),
    );
  });

  test('every screen section says which version has it', () => {
    expect(screens().length).toBeGreaterThan(0);
    for (const s of screens()) expect(firstLine(s.body), s.title).toMatch(/^\*\*(Both versions|Mac app only|Browser viewer only)\.?\*\*/);
  });

  test('The screens covers every page in the nav', () => {
    const titles = screens().map((s) => s.title);
    for (const name of navScreenNames()) expect(titles.some((t) => t.includes(name)), name).toBe(true);
  });
});

describe('manual: the metrics', () => {
  const GROUP = { ball: 'Ball', club: 'Club', impact: 'Impact', environment: 'Environment' } as const;
  const metrics = () => section(2, 'The metrics');

  test.each(FIELD_DEFS.map((f) => [f.label, f] as const))('%s has an entry under its group', (label, f) => {
    expect(section(4, label, section(3, GROUP[f.group], metrics()))).not.toBe('');
  });

  test.each(FIELD_DEFS.map((f) => [f.label, f] as const))("%s's fact line has its unit, and a sign exactly when signed", (label, f) => {
    const fact = firstLine(section(4, label, metrics()));
    expect(fact).toMatch(/^\*\*Unit:\*\* /);
    expect(fact).toContain(unitSuffix(f.key).trim() || 'none');
    expect(fact.includes('**Sign:**')).toBe(f.direction !== null);
  });

  test('the metrics section has no entry the app does not know', () => {
    expect(subsections(4, metrics()).map((s) => s.title).sort()).toEqual(FIELD_DEFS.map((f) => f.label).sort());
  });
});

describe("manual: the app's own numbers", () => {
  const numbers = () => section(2, "The app's own numbers");

  test('every dependent pair Explore flags is explained', () => {
    const text = section(3, 'Dependent pairs', numbers());
    for (const d of DEPENDENT_PAIRS) {
      const pair = `${fieldDef(d.a).label} and ${fieldDef(d.b).label}`;
      expect(explainsPair(text, fieldDef(d.a).label, fieldDef(d.b).label), pair).toBe(true);
    }
  });

  test('the strength words match the cut-offs the app uses', () => {
    const text = section(3, 'Correlation strength', numbers());
    for (const [word, cut] of [['strong', 0.7], ['moderate', 0.4], ['weak', 0.2]] as const) {
      expect(strength(cut)).toBe(word);
      expect(text, word).toMatch(new RegExp(`${word}[^\\n]*${cut}|${cut}[^\\n]*${word}`));
    }
  });

  test('no section is left as a placeholder', () => {
    expect(MANUAL).not.toContain('To be written.');
  });
});

describe('manual: statements corrected in review', () => {
  const numbers = () => section(2, "The app's own numbers");

  test('a zero value has a word only where the app prints one', () => {
    const intro = flat(section(2, 'The metrics'));
    for (const f of FIELD_DEFS.filter((d) => d.direction !== null)) {
      const word = (measurementParts(f.key, 0)?.suffix ?? '').slice(unitSuffix(f.key).length).trim();
      if (word) expect(intro).toContain(`except ${f.label}, which reads "${word}"`);
    }
    expect(intro).not.toContain('except on the face');
  });

  test('the Overview plot message for shots in a line is quoted as the app shows it', () => {
    const msg = source('apps/web/src/components/ShotPatternPanel.tsx').match(/'(No ellipse: [^']+)'/)?.[1];
    expect(msg).toBeTruthy();
    expect(flat(section(3, 'Dispersion ellipses', numbers()))).toContain(`"${msg}"`);
  });

  test('a target range is described as the tile shows it', () => {
    expect(source('apps/web/src/local/progression/MetricTile.tsx')).toContain('% in range`');
    const progression = flat(section(3, 'Progression', section(2, 'The screens')));
    expect(progression).toContain('"N% in range"');
    expect(progression).not.toContain('how many shots landed in it');
  });

  test("the Club gapping tile's sessions are any club's, as its subtitle says", () => {
    expect(source('apps/web/src/local/progression/SpecialTiles.tsx')).toContain('of any club');
    const tiles = flat(section(3, 'Progression tiles', numbers()));
    expect(tiles.slice(tiles.indexOf('**Club gapping**'))).toContain('of any club');
  });

  test("copying the data folder carries the README's quit-first warning", () => {
    expect(flat(source('README.md'))).toContain('Quit the app first');
    expect(flat(section(2, 'Your data'))).toContain('Quit the app first');
  });

  test.each([
    ['hitting down moves the path right of the H-plane (right-handed)', 'hitting down shifts the path right of the H-plane', 'hitting down shifts the path left'],
    ['the gear effect is worded as draw and fade, which mirror for left-handed golfers', 'a strike toward the toe tilts it toward a draw', 'toward the toe tilts it left'],
    ['a strong r says what curves the ball, not which way the face points', 'A strong r says face to path is what curves the ball', 'with a strong r, your face is open'],
    ['a stored copy is deleted as soon as nothing uses it', 'A copy is deleted as soon as no session uses it', 'cleaned up when the app starts'],
    ['Total is not said to lie along the target line', 'how far the ball went before it stopped', 'along the target line'],
    ['low strikes add spin on a driver, not on every club', 'On a driver, a strike low on the face adds spin', 'A strike low on the face adds spin'],
    ['handedness mirrors the club drawings and moves the 3D camera, not the flight', 'mirrors the face and club drawings', 'It flips the drawings'],
    ["the heat map's mirror image is a right-handed golfer's note", "mirror image of the Shot Inspector's face view", 'never flipped. Progression'],
    ['the calendar starts a new session rather than adding to one', 'it starts a new session on that day', 'from an empty day in the calendar'],
    ['file warnings show after import too, with no claim about most files', "in the session's Files panel", 'Most files show a few'],
    ['a fat shot is explained', 'hitting the ground before the ball (a fat shot)', 'risks fat shots.'],
    ['shaft lean is explained', 'leaning the shaft toward the target at impact takes loft off', 'because of shaft lean'],
    ['draw and fade are explained before they are used', 'a *draw* curves gently left and a *fade* gently right', '*draw* and *fade* below are for'],
    ['the face is the likely cause of the start line, not a certainty', 'the face was most likely pointing right', 'the face was pointing right at impact'],
    ['matrix outcomes are not always what the ball does', 'the outcomes (what they lead to)', 'the outcomes (what the ball does)'],
    ["the Mac app's Clear files is acknowledged", '**Clear files**', "In the Mac app there's nothing to clear"],
  ])('%s', (_, says, doesNotSay) => {
    expect(flat(MANUAL)).toContain(says);
    expect(flat(MANUAL)).not.toContain(doesNotSay);
  });
});
