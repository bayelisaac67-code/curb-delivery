// Real downtown San Francisco streets from OpenStreetMap, with a shortest-path
// search that respects one-way streets.
import raw from "./map.json";

export type LngLat = [number, number];
export type Spot = { id: string; label: string; at: LngLat };
type Edge = { a: number; b: number; one: number; m: number; w: number; n: string; g: LngLat[] };
export const MAP = raw as unknown as { nodes: LngLat[]; edges: Edge[]; extra: LngLat[][]; freeway: LngLat[][]; parks: LngLat[][] };

const KX = 111320 * Math.cos((37.78 * Math.PI) / 180), KY = 111320;
export const meters = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);

export const KITCHEN: Spot = { id: "kitchen", label: "Sample kitchen", at: [-122.4043, 37.7789] };
export const SPOTS: (Spot & { aliases: string[] })[] = [
  { id: "union", label: "Union Square", at: [-122.40757, 37.78792], aliases: ["union square"] },
  { id: "cityhall", label: "City Hall", at: [-122.41818, 37.77873], aliases: ["city hall", "civic center"] },
  { id: "asianart", label: "Asian Art Museum", at: [-122.41598, 37.78034], aliases: ["asian art museum", "asian art"] },
  { id: "sfmoma", label: "SFMOMA", at: [-122.40078, 37.78595], aliases: ["sfmoma", "sf moma", "moma", "museum of modern art"] },
  { id: "yerba", label: "Yerba Buena Gardens", at: [-122.40265, 37.78466], aliases: ["yerba buena gardens", "yerba buena"] },
  { id: "powell", label: "Powell Street Station", at: [-122.40694, 37.78496], aliases: ["powell street station", "powell station", "powell street", "powell"] },
  { id: "draves", label: "Victoria Manalo Draves Park", at: [-122.40606, 37.77693], aliases: ["victoria manalo draves park", "manalo draves park", "draves park"] },
  { id: "boeddeker", label: "Boeddeker Park", at: [-122.41235, 37.78395], aliases: ["boeddeker park", "boeddeker", "bodeker park", "eddy and jones"] },
];

export function nearest(p: LngLat) {
  let best = 0, d = Infinity;
  MAP.nodes.forEach((n, i) => { const m = meters(p, n); if (m < d) { d = m; best = i; } });
  return { node: best, m: d };
}

/** Turns a tap on the map into the closest corner, or null when it is too far from a street. */
export function spotAt(p: LngLat): Spot | null {
  if (!p.every(Number.isFinite)) return null;
  const { node, m } = nearest(p);
  if (m > 250) return null;
  const names = [...new Set(MAP.edges.filter((e) => (e.a === node || e.b === node) && e.n).map((e) => e.n))];
  const short = (n: string) => n.replace(/ Street$/, " St").replace(/ Avenue$/, " Ave");
  return { id: "corner-" + node, label: names.length > 1 ? `${short(names[0])} & ${short(names[1])}` : names[0] ? short(names[0]) : "Pinned corner", at: MAP.nodes[node] };
}

const OUT: { to: number; e: Edge; rev: boolean }[][] = MAP.nodes.map(() => []);
for (const e of MAP.edges) {
  OUT[e.a].push({ to: e.b, e, rev: false });
  if (!e.one) OUT[e.b].push({ to: e.a, e, rev: true });
}

export function route(from: LngLat, to: LngLat): { path: LngLat[]; meters: number } {
  const s = nearest(from).node, t = nearest(to).node;
  const dist = new Array(MAP.nodes.length).fill(Infinity), prev: ({ from: number; e: Edge; rev: boolean } | null)[] = dist.map(() => null), done = new Set<number>();
  dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < dist.length; i++) if (!done.has(i) && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === t) break;
    done.add(u);
    for (const o of OUT[u]) if (dist[u] + o.e.m < dist[o.to]) { dist[o.to] = dist[u] + o.e.m; prev[o.to] = { from: u, e: o.e, rev: o.rev }; }
  }
  const legs: LngLat[][] = [];
  for (let n = t; prev[n]; n = prev[n]!.from) legs.unshift(prev[n]!.rev ? [...prev[n]!.e.g].reverse() : prev[n]!.e.g);
  const path = legs.length ? legs.flatMap((g, i) => (i ? g.slice(1) : g)) : [MAP.nodes[s]];
  return { path, meters: Math.round(path.slice(1).reduce((n, p, i) => n + meters(path[i], p), 0)) };
}

/** Where the vehicle is after a fraction of the route, and which way it faces. */
export function along(path: LngLat[], f: number): { at: LngLat; i: number; angle: number } {
  if (path.length < 2) return { at: path[0], i: 0, angle: 0 };
  const len = path.slice(1).map((p, i) => meters(path[i], p));
  let left = Math.min(1, Math.max(0, f)) * len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < len.length; i++) {
    if (left <= len[i] || i === len.length - 1) {
      const k = len[i] ? Math.min(1, left / len[i]) : 1, a = path[i], b = path[i + 1];
      return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], i, angle: Math.atan2((a[1] - b[1]) * KY, (b[0] - a[0]) * KX) };
    }
    left -= len[i];
  }
  return { at: path[path.length - 1], i: path.length - 2, angle: 0 };
}
