import { useEffect, useMemo, useRef, useState } from "react";
import { type LngLat, KITCHEN, MAP, SPOTS, along } from "../shared/streets";
import type { Phase } from "../shared/order";

const O: LngLat = [-122.4195, 37.7918], KX = 111320 * Math.cos((37.78 * Math.PI) / 180), KY = 111320;
const xy = (p: LngLat): [number, number] => [(p[0] - O[0]) * KX, (O[1] - p[1]) * KY];
const back = (x: number, y: number): LngLat => [O[0] + x / KX, O[1] - y / KY];
const d = (g: LngLat[]) => "M" + g.map((p) => xy(p).map((n) => n.toFixed(0)).join(" ")).join("L");

const NAMED = ["Market Street", "Mission Street", "Howard Street", "Folsom Street", "Harrison Street", "Van Ness Avenue", "Geary Street", "Turk Street", "Pine Street", "Larkin Street", "Jones Street", "Powell Street", "6th Street", "8th Street", "3rd Street"];
const LABELS = NAMED.flatMap((n) => {
  const es = MAP.edges.filter((e) => e.n === n).sort((a, b) => b.m - a.m);
  if (!es.length) return [];
  const g = es[0].g.map(xy), a = g[0], b = g[g.length - 1];
  let r = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  if (r > 90) r -= 180; if (r < -90) r += 180;
  return [{ n: n.replace(" Street", "").replace(" Avenue", ""), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r }];
});

function Streets() {
  const roads = (w: number) => MAP.edges.filter((e) => e.w === w).map((e) => d(e.g)).join("");
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {MAP.parks.map((p, i) => <path key={i} d={d(p) + "Z"} className="park" />)}
      <path d={MAP.extra.map(d).join("")} className="road" strokeWidth="9" />
      <path d={roads(1)} className="road" strokeWidth="11" /><path d={roads(2)} className="road" strokeWidth="16" /><path d={roads(3)} className="road" strokeWidth="22" />
      <path d={MAP.freeway.map(d).join("")} className="freeway" strokeWidth="18" />
    </g>
  );
}

export function StreetMap(p: { path?: LngLat[]; to: { id?: string; label: string; at: LngLat } | null; f: number; phase?: Phase; pick?: (at: LngLat) => void }) {
  const box = useRef<SVGSVGElement>(null), [size, setSize] = useState([800, 600]);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize([e.contentRect.width || 800, e.contentRect.height || 600])); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const streets = useMemo(() => <Streets />, []);
  const view = useMemo(() => {
    const pts = (p.path ?? [...SPOTS.map((s) => s.at), KITCHEN.at]).map(xy), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    let x0 = Math.min(...xs) - 170, x1 = Math.max(...xs) + 170, y0 = Math.min(...ys) - 150, y1 = Math.max(...ys) + 190;
    const top = 80 / size[1]; // keep the pins clear of the status box
    y0 -= ((y1 - y0) * top) / (1 - top);
    const want = size[0] / size[1], w = x1 - x0, h = y1 - y0;
    if (w / h < want) { const e = (h * want - w) / 2; x0 -= e; x1 += e; } else { const e = (w / want - h) / 2; y0 -= e; y1 += e; }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [p.path, size]);
  const u = view.w / size[0]; // metres per screen pixel, so text and pins keep one size on screen
  const car = p.path && p.phase !== "done" ? along(p.path, p.f) : null, c = car && xy(car.at);
  const pin = (at: LngLat, label: string, cls: string, key?: string) => {
    const below = cls === "place" && ["Yerba Buena Gardens", "Victoria Manalo Draves Park"].includes(label);
    const [x, y] = xy(at), left = x > view.x + view.w * 0.78, right = x < view.x + view.w * 0.22;
    return (
      <g key={key ?? label} className={cls} transform={`translate(${x} ${y}) scale(${u})`}>
        <circle r={cls === "place" ? 5 : 9} /><text x={left ? 9 : right ? -9 : 0} y={below ? 21 : cls === "place" ? -11 : -16} textAnchor={left ? "end" : right ? "start" : "middle"}>{label}</text>
      </g>
    );
  };
  return (
    <svg ref={box} className={"map" + (p.pick ? " pick" : "")} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={p.path ? `Route to ${p.to?.label}` : "Map of downtown San Francisco"}
      onClick={(e) => { if (!p.pick) return; const r = box.current!.getBoundingClientRect(); p.pick(back(view.x + ((e.clientX - r.left) / r.width) * view.w, view.y + ((e.clientY - r.top) / r.height) * view.h)); }}>
      {streets}
      <g className="names">{LABELS.filter((l) => u < 3 || !["Powell", "Mission", "8th", "Jones"].includes(l.n)).map((l) => <text key={l.n} transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${u})`} textAnchor="middle" dy="4">{l.n}</text>)}</g>
      {p.path && <path d={d(p.path)} className="route" strokeWidth={9 * u} fill="none" />}
      {car && c && p.phase !== "cooking" && <path d={d([...p.path!.slice(0, car.i + 1), car.at])} className="gone" strokeWidth={9 * u} fill="none" />}
      {!p.path && SPOTS.filter((s) => s.id !== p.to?.id).map((s) => pin(s.at, s.label, "place"))}
      {pin(KITCHEN.at, KITCHEN.label, "kitchen")}
      {p.to && pin(p.path ? p.path[p.path.length - 1] : p.to.at, p.to.label, "goal", "goal")}
      {car && c && (
        <g transform={`translate(${c[0]} ${c[1]}) scale(${u * 1.15}) rotate(${(car.angle * 180) / Math.PI})`} className="car">
          <rect x="-20" y="-11" width="8" height="22" rx="2" /><rect x="10" y="-11" width="8" height="22" rx="2" />
          <rect x="-24" y="-9" width="48" height="18" rx="5" className="shell" /><rect x="13" y="-6" width="6" height="12" rx="2" className="glass" />
        </g>
      )}
    </svg>
  );
}
