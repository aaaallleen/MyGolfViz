import { useId, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { linear, niceTicks } from './scale';
import { BORDER, FONT, GRID, INK, MUTED, PANEL, SOFT, SURFACE } from './theme';

export const SCATTER_WIDTH = 640;

export interface ScatterPoint {
  id: string;
  x: number;
  y: number;
  /** Fill colour; null draws the dot hollow (the shot has no value for the colour metric). */
  color: string | null;
  /** The dot's accessible name. */
  label: string;
  /** Lines shown on hover or focus. */
  tooltip: readonly string[];
  /** Drawn with a dashed outline. */
  excluded?: boolean;
}

export interface ScatterPlotProps {
  points: readonly ScatterPoint[];
  xTitle: string;
  yTitle: string;
  tick: { x(v: number): string; y(v: number): string };
  /** Picked shot ids: drawn on top with a ring while the rest fade. */
  picked: readonly string[];
  /** Least-squares line, drawn from x = from to x = to. */
  trend: { slope: number; intercept: number; from: number; to: number } | null;
  ariaLabel: string;
  onToggle(id: string): void;
  /** A box dragged over the plot: the ids inside, left to right; `additive` when Shift was held. */
  onBrush(ids: string[], additive: boolean): void;
  /** The dot menu: anchored to the dot (keyboard) or to the pointer, in client coordinates. */
  onMenu(id: string, anchor: Element | { x: number; y: number }): void;
  width?: number;
}

export interface DataBox { x0: number; x1: number; y0: number; y1: number }

/** Shots inside the box (edges included), left to right; the box's corners may come in either order. */
export function idsInBox(points: readonly { id: string; x: number; y: number }[], box: DataBox): string[] {
  const [xlo, xhi] = box.x0 <= box.x1 ? [box.x0, box.x1] : [box.x1, box.x0];
  const [ylo, yhi] = box.y0 <= box.y1 ? [box.y0, box.y1] : [box.y1, box.y0];
  return points
    .filter((p) => p.x >= xlo && p.x <= xhi && p.y >= ylo && p.y <= yhi)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((p) => p.id);
}

const L = 64, R = 16, T = 30, B = 46;
const LONG_PRESS_MS = 500;
/** Movement (px) that cancels a long press or turns a press on the background into a drag box. */
const PRESS_SLOP = 8, DRAG_MIN = 4;
const FADED = 0.25;
const r1 = (n: number) => Number(n.toFixed(1));

/** Data extent padded 6% each side; one value → ±1 around it; none → [−1, 1]. */
function domain(vs: readonly number[]): [number, number] {
  if (vs.length === 0) return [-1, 1];
  let lo = Infinity, hi = -Infinity;
  for (const v of vs) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (lo === hi) return [lo - 1, hi + 1];
  const pad = (hi - lo) * 0.06;
  return [lo - pad, hi + pad];
}

interface Drag { x0: number; y0: number; x1: number; y1: number; additive: boolean; moved: boolean }

export function ScatterPlot({
  points, xTitle, yTitle, tick, picked, trend, ariaLabel, onToggle, onBrush, onMenu, width = SCATTER_WIDTH,
}: ScatterPlotProps) {
  const W = width;
  const H = Math.round(W * 0.6);
  const clipId = `fsa-scatter-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const dots = useRef(new Map<string, SVGCircleElement>());
  const [focusId, setFocusId] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; fired: boolean }>({ timer: null, x: 0, y: 0, fired: false });

  const [xlo, xhi] = domain(points.map((p) => p.x));
  const [ylo, yhi] = domain(points.map((p) => p.y));
  const sx = linear(xlo, xhi, L, W - R);
  const sy = linear(ylo, yhi, H - B, T);
  const fromSx = linear(L, W - R, xlo, xhi);
  const fromSy = linear(H - B, T, ylo, yhi);
  const xTicks = niceTicks(xlo, xhi, 6);
  const yTicks = niceTicks(ylo, yhi, 5);

  const pickedSet = new Set(picked);
  const anyPicked = points.some((p) => pickedSet.has(p.id));
  // Keyboard order: left to right.
  const order = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const tabId = order.some((p) => p.id === focusId) ? focusId : order[0]?.id ?? null;
  // The dots keep their order in the DOM: moving a focused SVG node (to raise a picked dot) blurs it in browsers,
  // which would drop keyboard focus after every pick. Picked dots are drawn again on top, in their own layer.
  const pickedPoints = points.filter((p) => pickedSet.has(p.id));

  const moveFocus = (id: string | undefined) => {
    if (id === undefined) return;
    setFocusId(id);
    dots.current.get(id)?.focus();
  };
  const onDotKey = (e: KeyboardEvent<SVGCircleElement>, id: string) => {
    const i = order.findIndex((p) => p.id === id);
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); moveFocus(order[i + 1]?.id); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); moveFocus(order[i - 1]?.id); }
    else if (e.key === 'Home') { e.preventDefault(); moveFocus(order[0]?.id); }
    else if (e.key === 'End') { e.preventDefault(); moveFocus(order[order.length - 1]?.id); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(id); }
    else if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); onMenu(id, e.currentTarget); }
  };

  const cancelPress = () => {
    if (press.current.timer) clearTimeout(press.current.timer);
    press.current.timer = null;
  };
  const onDotPointerDown = (e: ReactPointerEvent<SVGCircleElement>, id: string) => {
    press.current.fired = false;
    if (e.pointerType !== 'touch') return;
    cancelPress();
    const x = e.clientX, y = e.clientY;
    press.current = {
      x, y, fired: false,
      timer: setTimeout(() => {
        press.current.timer = null;
        press.current.fired = true;
        onMenu(id, { x, y });
      }, LONG_PRESS_MS),
    };
  };
  const onDotClick = (id: string) => {
    if (press.current.fired) { press.current.fired = false; return; }
    onToggle(id);
  };
  const onDotContextMenu = (e: ReactMouseEvent<SVGCircleElement>, id: string) => {
    e.preventDefault();
    // A long press already opened the menu; some browsers follow it with a contextmenu event.
    if (press.current.fired) return;
    onMenu(id, { x: e.clientX, y: e.clientY });
  };
  const onDotPointerMove = (e: ReactPointerEvent<SVGCircleElement>) => {
    if (press.current.timer && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > PRESS_SLOP) cancelPress();
  };

  /** Client coordinates → viewBox coordinates; null where the browser can't map them (no layout, e.g. jsdom). */
  const toView = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const ctm = svgRef.current?.getScreenCTM?.();
    if (!ctm) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };
  // Dragging a box is for mouse and pen; on touch, a drag scrolls the page and dots are tapped one at a time.
  const onBackgroundDown = (e: ReactPointerEvent<SVGRectElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const p = toView(e.clientX, e.clientY);
    if (!p) return;
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive: e.shiftKey, moved: false });
  };
  const onSvgMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const p = toView(e.clientX, e.clientY);
    if (!p) return;
    const moved = drag.moved || Math.hypot(p.x - drag.x0, p.y - drag.y0) > DRAG_MIN;
    setDrag({ ...drag, x1: Math.min(Math.max(p.x, L), W - R), y1: Math.min(Math.max(p.y, T), H - B), moved });
  };
  const onSvgUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    setDrag(null);
    if (!drag.moved) return;
    const ids = idsInBox(points, { x0: fromSx(drag.x0), x1: fromSx(drag.x1), y0: fromSy(drag.y0), y1: fromSy(drag.y1) });
    onBrush(ids, drag.additive || e.shiftKey);
  };

  const tipId = hovered ?? focused;
  const tipPoint = points.find((p) => p.id === tipId) ?? null;
  const tooltip = tipPoint && tipPoint.tooltip.length > 0 ? (() => {
    const lineH = 16, padX = 8, padY = 6;
    const w = Math.max(...tipPoint.tooltip.map((l) => l.length)) * 6.6 + padX * 2;
    const h = tipPoint.tooltip.length * lineH + padY * 2 - 4;
    const px = sx(tipPoint.x), py = sy(tipPoint.y);
    const x = px + 12 + w > W - R ? px - 12 - w : px + 12;
    const y = Math.min(Math.max(py - h / 2, T), H - B - h);
    return (
      <g data-role="tooltip" pointerEvents="none" fontFamily={FONT} fontSize={12}>
        <rect x={r1(Math.max(x, 2))} y={r1(y)} width={r1(w)} height={r1(h)} rx={6} fill={PANEL} stroke={BORDER} />
        {tipPoint.tooltip.map((line, i) => (
          <text key={i} x={r1(Math.max(x, 2) + padX)} y={r1(y + padY + 10 + i * lineH)} fill={i === 0 ? INK : SOFT}>{line}</text>
        ))}
      </g>
    );
  })() : null;

  const trendLine = trend && Number.isFinite(trend.slope) && Number.isFinite(trend.intercept) ? (
    <line data-role="trend" clipPath={`url(#${clipId})`}
      x1={r1(sx(trend.from))} y1={r1(sy(trend.slope * trend.from + trend.intercept))}
      x2={r1(sx(trend.to))} y2={r1(sy(trend.slope * trend.to + trend.intercept))}
      stroke={INK} strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" />
  ) : null;

  return (
    <svg ref={svgRef} role="group" aria-label={ariaLabel} viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none' }}
      onPointerMove={onSvgMove} onPointerUp={onSvgUp} onPointerCancel={() => setDrag(null)}>
      <defs>
        <clipPath id={clipId}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath>
      </defs>
      <rect x={0} y={0} width={W} height={H} rx={8} fill={SURFACE} />
      <rect data-role="plot-area" x={L} y={T} width={W - L - R} height={H - T - B} fill={SURFACE}
        style={{ cursor: 'crosshair' }} onPointerDown={onBackgroundDown} />
      <g stroke={GRID} strokeWidth={1} pointerEvents="none">
        {xTicks.map((t) => <line key={`gx${t}`} x1={r1(sx(t))} y1={T} x2={r1(sx(t))} y2={H - B} />)}
        {yTicks.map((t) => <line key={`gy${t}`} x1={L} y1={r1(sy(t))} x2={W - R} y2={r1(sy(t))} />)}
      </g>
      <g stroke={MUTED} strokeWidth={1.25} strokeDasharray="5 4" pointerEvents="none">
        {xlo < 0 && xhi > 0 && <line data-role="zero-x" x1={r1(sx(0))} y1={T} x2={r1(sx(0))} y2={H - B} />}
        {ylo < 0 && yhi > 0 && <line data-role="zero-y" x1={L} y1={r1(sy(0))} x2={W - R} y2={r1(sy(0))} />}
      </g>
      <g fill={MUTED} fontSize={11} fontFamily={FONT} pointerEvents="none">
        {xTicks.map((t) => <text key={`tx${t}`} x={r1(sx(t))} y={H - B + 16} textAnchor="middle">{tick.x(t)}</text>)}
        {yTicks.map((t) => <text key={`ty${t}`} x={L - 6} y={r1(sy(t) + 4)} textAnchor="end">{tick.y(t)}</text>)}
        <text x={W - R} y={H - 8} textAnchor="end" fontSize={12} fill={SOFT}>{xTitle}</text>
        <text x={8} y={18} fontSize={12} fill={SOFT}>{yTitle}</text>
      </g>
      {trendLine}
      <g>
        {points.map((p) => {
          const on = pickedSet.has(p.id);
          const faded = anyPicked && !on;
          const hollow = p.color === null;
          const stroke = on ? INK : hollow ? MUTED : p.excluded ? SOFT : SURFACE;
          return (
            <circle
              key={p.id}
              ref={(el) => { if (el) dots.current.set(p.id, el); else dots.current.delete(p.id); }}
              data-shot-id={p.id}
              data-picked={on ? 'true' : 'false'}
              data-hollow={hollow ? 'true' : undefined}
              data-excluded={p.excluded ? 'true' : undefined}
              role="button"
              aria-label={p.label}
              aria-pressed={on}
              tabIndex={p.id === tabId ? 0 : -1}
              cx={r1(sx(p.x))}
              cy={r1(sy(p.y))}
              r={on ? 6.5 : 5}
              fill={p.color ?? 'none'}
              fillOpacity={faded ? FADED : 0.9}
              stroke={stroke}
              strokeOpacity={faded ? 0.4 : 1}
              strokeWidth={on || hollow || p.excluded ? 2 : 1.5}
              strokeDasharray={p.excluded ? '2.5 2' : undefined}
              style={{ cursor: 'pointer', outline: 'none' }}
              onClick={() => onDotClick(p.id)}
              onContextMenu={(e) => onDotContextMenu(e, p.id)}
              onKeyDown={(e) => onDotKey(e, p.id)}
              onFocus={() => { setFocusId(p.id); setFocused(p.id); }}
              onBlur={() => setFocused((f) => (f === p.id ? null : f))}
              onPointerEnter={() => setHovered(p.id)}
              onPointerLeave={() => { setHovered((h) => (h === p.id ? null : h)); cancelPress(); }}
              onPointerDown={(e) => onDotPointerDown(e, p.id)}
              onPointerMove={onDotPointerMove}
              onPointerUp={cancelPress}
              onPointerCancel={cancelPress}
            />
          );
        })}
      </g>
      {/* Picked dots again, above every other dot. Mouse and touch reach them here; keyboard and screen readers use the dots above. */}
      {pickedPoints.length > 0 && (
        <g data-role="picked-layer" aria-hidden="true">
          {pickedPoints.map((p) => (
            <circle key={p.id} cx={r1(sx(p.x))} cy={r1(sy(p.y))} r={6.5}
              fill={p.color ?? 'none'} fillOpacity={0.9} stroke={INK} strokeWidth={2}
              strokeDasharray={p.excluded ? '2.5 2' : undefined}
              style={{ cursor: 'pointer' }}
              onClick={() => onDotClick(p.id)}
              onContextMenu={(e) => onDotContextMenu(e, p.id)}
              onPointerDown={(e) => onDotPointerDown(e, p.id)}
              onPointerMove={onDotPointerMove}
              onPointerUp={cancelPress}
              onPointerCancel={cancelPress}
              onPointerEnter={() => setHovered(p.id)}
              onPointerLeave={() => { setHovered((h) => (h === p.id ? null : h)); cancelPress(); }} />
          ))}
        </g>
      )}
      {focused && (() => {
        const p = points.find((q) => q.id === focused);
        return p ? (
          <circle data-role="focus-ring" cx={r1(sx(p.x))} cy={r1(sy(p.y))} r={pickedSet.has(p.id) ? 10.5 : 9}
            fill="none" stroke={INK} strokeWidth={2} pointerEvents="none" />
        ) : null;
      })()}
      {drag?.moved && (
        <rect data-role="brush" x={r1(Math.min(drag.x0, drag.x1))} y={r1(Math.min(drag.y0, drag.y1))}
          width={r1(Math.abs(drag.x1 - drag.x0))} height={r1(Math.abs(drag.y1 - drag.y0))}
          fill={INK} fillOpacity={0.08} stroke={INK} strokeOpacity={0.6} strokeDasharray="4 3" pointerEvents="none" />
      )}
      {tooltip}
    </svg>
  );
}
