import { memo, useEffect, useMemo, useRef, useState } from "react";
import outlines from "../shared/buildings.json";
import { type LngLat, KITCHEN, MAP, SPOTS, along } from "../shared/streets";
import above from "./pictures/above.webp";
import type { Phase } from "../shared/order";

const O: LngLat = [-122.4195, 37.7918], KX = 111320 * Math.cos((37.78 * Math.PI) / 180), KY = 111320;
const xy = (p: LngLat): [number, number] => [(p[0] - O[0]) * KX, (O[1] - p[1]) * KY];
const back = (x: number, y: number): LngLat => [O[0] + x / KX, O[1] - y / KY];
const d = (g: LngLat[]) => "M" + g.map((p) => xy(p).map((n) => n.toFixed(0)).join(" ")).join("L");
const EDGE = { w: 2092, h: 1830 }; // the mapped area, in metres

type View = { x: number; y: number; w: number; h: number };
const box = (v: View) => `${v.x} ${v.y} ${v.w} ${v.h}`;

const NAMED = ["Market Street", "Mission Street", "Howard Street", "Folsom Street", "Harrison Street", "Geary Street", "Turk Street", "Pine Street", "Larkin Street", "Jones Street", "Powell Street", "6th Street", "8th Street", "3rd Street"];
const LABELS = NAMED.flatMap((n) => {
  const es = MAP.edges.filter((e) => e.n === n).sort((a, b) => b.m - a.m);
  if (!es.length) return [];
  const g = es[0].g.map(xy), a = g[0], b = g[g.length - 1];
  let r = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  if (r > 90) r -= 180; if (r < -90) r += 180;
  return [{ n: n.replace(" Street", " St"), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r }];
});

const City = memo(function City() {
  const roads = (w: number) => MAP.edges.filter((e) => e.w === w).map((e) => d(e.g)).join("");
  const blocks = (outlines as number[][]).map((b) => `M${b[0]} ${b[1]}l${b.slice(2).join(" ")}z`).join("");
  return (
    <>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {MAP.parks.map((p, i) => <path key={i} d={d(p) + "Z"} className="park" />)}
        <path d={MAP.extra.map(d).join("")} className="road" strokeWidth="9" />
        <path d={roads(1)} className="road" strokeWidth="11" /><path d={roads(2)} className="road" strokeWidth="15" /><path d={roads(3)} className="road" strokeWidth="20" />
        <path d={blocks} className="block" />
        <path d={MAP.freeway.map(d).join("")} className="freeway" strokeWidth="18" />
      </g>
    </>
  );
});

/** Glides the camera to a new view instead of jumping. */
function useCamera(target: View) {
  const [view, set] = useState(target), now = useRef(target);
  useEffect(() => {
    const from = now.current, t0 = performance.now(), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    let id = 0;
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 4), mix = (a: number, b: number) => a + (b - a) * e;
      now.current = { x: mix(from.x, target.x), y: mix(from.y, target.y), w: mix(from.w, target.w), h: mix(from.h, target.h) };
      set(now.current); if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [target]);
  return view;
}

type Props = { path?: LngLat[]; to: { id?: string; label: string; at: LngLat } | null; f: number; phase?: Phase; pick?: (at: LngLat) => void; choose?: (label: string) => void; /** A card to lay over the corner the route leaves free. */ card?: React.ReactNode };
export function StreetMap(p: Props) {
  const el = useRef<HTMLDivElement>(null), [size, setSize] = useState([800, 600]);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize([e.contentRect.width || 800, e.contentRect.height || 600])); ro.observe(el.current!); return () => ro.disconnect(); }, []);
  const stopped = !!p.path && (p.phase === "arrived" || p.phase === "open"), small = size[0] < 560;
  const target = useMemo(() => {
    const pts = (stopped ? [p.path![p.path!.length - 1]] : p.path ?? [...SPOTS.map((s) => s.at), KITCHEN.at]).map(xy), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    // Margins in screen pixels, so pins, labels and the credit always have room.
    const [side, top, low] = p.path ? (small ? [54, 68, 46] : [54, 84, 58]) : [small ? 44 : 60, small && p.to ? 72 : 40, small ? 74 : 60];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const m = stopped ? 230 / Math.min(...size) : Math.max((x1 - x0) / (size[0] - side * 2), (y1 - y0) / (size[1] - top - low), 0.4), wide = Math.min(EDGE.w / size[0], EDGE.h / size[1]), mm = stopped ? m : Math.min(m, wide), w = size[0] * mm, h = size[1] * mm;
    // Never show past the edge of the mapped area, unless the screen is too big for it.
    const keep = (v: number, span: number, all: number) => (span > all ? (all - span) / 2 : Math.min(Math.max(v, 0), all - span));
    let y = stopped ? y0 - h * 0.52 : (y0 + y1 - h + (low - top) * mm) / 2;
    if (p.to && !p.path) { const g = xy(p.to.at)[1]; y = Math.max(Math.min(y, g - 76 * mm), g + 40 * mm - h); }
    return { x: keep((x0 + x1 - w) / 2, w, EDGE.w), y: keep(y, h, EDGE.h), w, h };
  }, [p.path, p.to, size, stopped]);
  const view = useCamera(target), u = view.w / size[0]; // metres per screen pixel, so text and pins keep one size
  const car = p.path && p.phase !== "done" ? along(p.path, p.f) : null, c = car && xy(car.at);
  const label = (x: number, text: string, y: number) => {
    const at = (x - view.x) / view.w, end = at > 0.8, start = at < 0.2;
    return <text x={end ? 10 : start ? -10 : 0} y={y} textAnchor={end ? "end" : start ? "start" : "middle"}>{text}</text>;
  };
  const trip = p.path && String([p.path.length, p.path[p.path.length - 1]]);
  const free = useMemo(() => {
    if (!p.path) return "bl";
    const W = 380, H = 184, pts = Array.from({ length: 81 }, (_, i) => xy(along(p.path!, i / 80).at)).map(([x, y]) => [((x - target.x) / target.w) * size[0], ((y - target.y) / target.h) * size[1]]);
    const [gx, gy] = pts[80]; for (const x of [-70, 0, 70]) for (const y of [-60, -30]) pts.push([gx + x, gy + y]);
    const hits = (left: boolean, low: boolean) => pts.filter(([x, y]) => (left ? x < W : x > size[0] - W) && (low ? y > size[1] - H : y < H)).length;
    return ([["bl", hits(true, true)], ["tl", hits(true, false)], ["tr", hits(false, false)], ["br", hits(false, true)]] as [string, number][]).reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    // Chosen once per trip, so the card doesn't move when the vehicle stops.
  }, [trip, size]);
  const goal = p.to && xy(p.path ? p.path[p.path.length - 1] : p.to.at), kitchen = xy(KITCHEN.at);
  return (
    <div ref={el} className={"map" + (p.pick ? " pick" : "") + (small ? " small" : "")} role="group" aria-label={p.path ? `Route to ${p.to?.label}` : "Map of downtown San Francisco"}
      onClick={(e) => { if (!p.pick) return; const r = el.current!.getBoundingClientRect(); p.pick(back(view.x + ((e.clientX - r.left) / r.width) * view.w, view.y + ((e.clientY - r.top) / r.height) * view.h)); }}>
      <svg viewBox={box(view)} className="city" aria-hidden="true"><City /></svg>
      <svg viewBox={box(view)} className="marks">
        <g className="names" aria-hidden="true">{LABELS.filter((l) => (p.path || l.n !== "Powell St") && (small ? !!p.path && ["Market St", "6th St", "Harrison St"].includes(l.n) || stopped : true)).map((l) => <text key={l.n} transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${u})`} textAnchor="middle" dy="4">{l.n}</text>)}</g>
        {p.path && <><path d={d(p.path)} className="route-edge" strokeWidth={13 * u} /><path d={d(p.path)} className="route" strokeWidth={8 * u} /></>}
        {car && p.phase !== "cooking" && <path d={d([...p.path!.slice(0, car.i + 1), car.at])} className="gone" strokeWidth={8 * u} />}
        {!p.path && SPOTS.filter((s) => s.id !== p.to?.id).map((s) => {
          const [x, y] = xy(s.at), low = ["yerba", "draves", "boeddeker", small ? "" : "cityhall"].includes(s.id), go = () => p.choose?.(s.label);
          return (
            <g key={s.id} className="place" transform={`translate(${x} ${y}) scale(${u})`} role="button" tabIndex={0} aria-label={`Deliver to ${s.label}`}
              onClick={(e) => { e.stopPropagation(); go(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}>
              <circle r="20" className="reach" /><circle r="6" className="dot" />{label(x, small ? s.label.replace("Victoria Manalo ", "").replace(" Street Station", " Station") : s.label, low ? 22 : -13)}
            </g>
          );
        })}
        {!stopped && !(small && p.to && !p.path) && <g className="kitchen" transform={`translate(${kitchen[0]} ${kitchen[1]}) scale(${u})`}><rect x="-13" y="-13" width="26" height="26" rx="8" /><path d="M-5-6v4a2.500 2.500 0 0 0 5 0v-4M-2.500-6V7M5 7V-6q-3.500 2-3.500 7H5" />{!(small && p.path) && label(kitchen[0], KITCHEN.label, small ? -20 : 29)}</g>}
        {goal && <g className="goal" transform={`translate(${goal[0]} ${goal[1]}) scale(${u})`}><ellipse rx="9" ry="4" className="under" />{!stopped && <><path d="M0 0C-5-9-15-15-15-26a15 15 0 0 1 30 0C15-15 5-9 0 0z" /><circle cy="-26" r="5.500" /></>}{label(goal[0], p.to!.label, stopped ? -76 : -50)}</g>}
        {car && c && (
          <g transform={`translate(${c[0]} ${c[1]}) scale(${u * (stopped ? 1.7 : 1)}) rotate(${(car.angle * 180) / Math.PI - 90})`} className="car">
            <rect x="-16" y="-31" width="32" height="62" rx="9" /><path d="M-9 33h18l-9 11z" /><image href={above} x="-13.500" y="-28.500" width="27" height="57" />
          </g>
        )}
      </svg>
      {p.card && <div className={"card " + free}>{p.card}</div>}
    </div>
  );
}
