// Turning a cart into a trip, and checking the pickup code at the door.
import { type Line, type State, count, total } from "./cart";
import { itemById } from "./menu";
import { KITCHEN, type LngLat, type Spot, route } from "./streets";

export const SPEEDUP = 15; // the simulation runs this many times faster than real life
export const METERS_PER_SECOND = 4.5; // about 10 mph
const COOK_MS = 12_000;
export const MAX_TRIES = 5, LOCK_MS = 60_000;

export type Order = {
  lines: Line[]; total: number; spot: Spot; path: LngLat[]; meters: number; doors: string[];
  code: string; tries: number; lockedUntil: number;
  placedAt: number; departAt: number; arriveAt: number; openedAt?: number; shutAt?: number; cancelledAt?: number;
};
export type Phase = "cooking" | "driving" | "arrived" | "open" | "done" | "cancelled";

export function doorsFor(cart: Line[]) {
  const n = (p: string, many: number) => Array.from({ length: many }, (_, i) => p + (i + 1));
  return [...n("P", count(cart, "pizza")), ...n("H", Math.ceil(count(cart, "hot") / 4)), ...n("C", Math.ceil(count(cart, "cold") / 6))];
}
export const doorKind = (d: string) => (d[0] === "P" ? "Pizza" : d[0] === "H" ? "Hot" : "Cold");

export function makeOrder(s: State, now: number, code: string): Order | { problem: string } {
  if (!s.cart.length || s.cart.some((l) => !itemById(l.id))) return { problem: "Your order is empty. What would you like?" };
  if (!s.spot) return { problem: "Where should it go? Say a place like Union Square, or tap the map." };
  const { path, meters } = route(KITCHEN.at, s.spot.at);
  const departAt = now + COOK_MS;
  return {
    lines: s.cart, total: total(s.cart), spot: { id: s.spot.id, label: s.spot.label, at: s.spot.at }, path, meters, doors: doorsFor(s.cart), code, tries: 0, lockedUntil: 0,
    placedAt: now, departAt, arriveAt: departAt + Math.max(4000, Math.round((meters / METERS_PER_SECOND / SPEEDUP) * 1000)),
  };
}

export function phase(o: Pick<Order, "departAt" | "arriveAt" | "openedAt" | "shutAt" | "cancelledAt">, now: number): Phase {
  if (o.cancelledAt) return "cancelled";
  if (o.shutAt) return "done";
  if (o.openedAt) return "open";
  return now < o.departAt ? "cooking" : now < o.arriveAt ? "driving" : "arrived";
}

export type Unlock = { ok: boolean; say: string; patch: Partial<Pick<Order, "tries" | "lockedUntil" | "openedAt">> };
export function tryCode(o: Order, code: string, now: number): Unlock {
  const p = phase(o, now);
  if (p === "open") return { ok: true, say: "The doors are already open.", patch: {} };
  if (p !== "arrived") return { ok: false, say: p === "cooking" || p === "driving" ? "Codes work once the vehicle has stopped at your spot." : "This order is finished.", patch: {} };
  if (now < o.lockedUntil) return { ok: false, say: `Too many wrong codes. Try again in ${Math.ceil((o.lockedUntil - now) / 1000)} seconds.`, patch: {} };
  if (code === o.code) return { ok: true, say: "Code accepted. Your doors are open.", patch: { openedAt: now, tries: 0 } };
  const tries = o.tries + 1;
  if (tries >= MAX_TRIES) return { ok: false, say: "Too many wrong codes. The keypad is locked for a minute.", patch: { tries: 0, lockedUntil: now + LOCK_MS } };
  return { ok: false, say: `Wrong code. ${MAX_TRIES - tries} ${MAX_TRIES - tries === 1 ? "try" : "tries"} left.`, patch: { tries } };
}

export const minutes = (o: Order) => Math.max(1, Math.round(((o.arriveAt - o.placedAt) * SPEEDUP) / 60000));
export const placedText = (o: Order) => `Ordered. It's going to ${o.spot.label}, ${(o.meters / 1609.34).toFixed(1)} miles, about ${minutes(o)} minutes. Your pickup code is ${o.code}.`;
export const arrivedText = (o: Order) => `Your vehicle is at ${o.spot.label}. Enter ${o.code} on its screen to open ${o.doors.length === 1 ? "door" : "doors"} ${o.doors.join(", ")}.`;
export function statusText(o: Order, now: number) {
  const p = phase(o, now), left = Math.max(1, Math.round(((o.arriveAt - now) * SPEEDUP) / 60000));
  if (p === "cooking") return `The kitchen is packing your order. About ${left} minutes until it reaches ${o.spot.label}.`;
  if (p === "driving") return `It's on the road, about ${left} ${left === 1 ? "minute" : "minutes"} from ${o.spot.label}. Your code is ${o.code}.`;
  if (p === "arrived") return arrivedText(o);
  return p === "open" ? "Your doors are open. Take your food, then shut them." : "That order is finished. What would you like next?";
}
