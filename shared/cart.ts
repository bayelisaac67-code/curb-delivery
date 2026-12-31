// One set of rules for changing an order. The typed rules, the Mastra agent and
// the plus and minus buttons all go through applyOp, so none can skip a check.
import { EXTRAS, SIZES, extraById, itemById, money, type Size } from "./menu";
import { SPOTS, type Spot } from "./streets";

export type Line = { key: string; id: string; size?: Size; extras: string[]; qty: number };
export type State = { cart: Line[]; spot: Spot | null; pending: { qty: number; size?: Size } | null };
export type Op =
  | { t: "add"; id: string; size?: Size; extras?: string[]; qty?: number }
  | { t: "qty"; key: string; qty: number }
  | { t: "size"; key: string; size: Size }
  | { t: "extra"; key: string; extra: string; on: boolean }
  | { t: "remove"; id: string }
  | { t: "spot"; id: string }
  | { t: "clear" };

export const EMPTY: State = { cart: [], spot: null, pending: null };
// What one vehicle can carry on the customer's side.
export const LIMITS = { pizza: 4, hot: 8, cold: 12 } as const;
const WORDS = { pizza: "pizzas", hot: "hot items", cold: "drinks" } as const;

const keyOf = (id: string, size: Size | undefined, extras: string[]) => [id, size ?? "", [...extras].sort().join("+")].join("|");
export const count = (cart: Line[], kind: keyof typeof LIMITS) =>
  cart.reduce((n, l) => n + (itemById(l.id)?.kind === kind ? l.qty : 0), 0);

export function linePrice(l: Line) {
  const item = itemById(l.id)!;
  const base = typeof item.price === "number" ? item.price : item.price[l.size ?? "medium"];
  return (base + l.extras.reduce((n, e) => n + (extraById(e)?.price ?? 0), 0)) * l.qty;
}
export const total = (cart: Line[]) => cart.reduce((n, l) => n + linePrice(l), 0);

export function lineName(l: Line) {
  const item = itemById(l.id)!;
  const lower = item.name.replace(/^(?!BBQ)./, (c) => c.toLowerCase()), many = l.qty > 1 ? "s" : "";
  const name = l.size ? `${l.size} ${lower}${many}` : item.kind === "hot" ? `portion${many} of ${lower}` : lower + many;
  const extras = l.extras.map((e) => extraById(e)!.name);
  return name + (extras.length ? ` with ${list(extras)}` : "");
}
export const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const cartText = (cart: Line[]) => list(cart.map((l) => `${l.qty} ${lineName(l)}`));

function merge(cart: Line[]) {
  const out: Line[] = [];
  for (const l of cart) {
    if (l.qty <= 0) continue;
    const key = keyOf(l.id, l.size, l.extras);
    const same = out.find((o) => o.key === key);
    if (same) same.qty += l.qty;
    else out.push({ ...l, key });
  }
  return out;
}

/** Returns the new state, or the old one with a problem to tell the customer. */
export function applyOp(s: State, op: Op): { state: State; problem?: string } {
  const bad = (problem: string) => ({ state: s, problem });
  const commit = (cart: Line[]) => {
    const next = merge(cart);
    for (const k of ["pizza", "hot", "cold"] as const)
      if (count(next, k) > LIMITS[k] && count(next, k) > count(s.cart, k)) return bad(`One vehicle carries up to ${LIMITS[k]} ${WORDS[k]}, so I left that out.`);
    return { state: { ...s, cart: next } };
  };
  switch (op.t) {
    case "add": {
      const item = itemById(op.id);
      if (!item) return bad("That isn't on the menu.");
      const qty = op.qty ?? 1;
      if (!Number.isInteger(qty) || qty < 1) return bad("I need a whole number of those.");
      const pizza = item.kind === "pizza";
      if (op.size && !SIZES.includes(op.size)) return bad("Pizzas come in small, medium and large.");
      const extras = pizza ? [...new Set(op.extras ?? [])].filter((e) => EXTRAS.some((x) => x.id === e)).sort() : [];
      const r = commit([...s.cart, { key: "", id: item.id, size: pizza ? op.size ?? "medium" : undefined, extras, qty }]);
      return r.state === s ? r : { state: { ...r.state, pending: null } };
    }
    case "qty": {
      if (!s.cart.some((l) => l.key === op.key)) return bad("That isn't in your order.");
      if (!Number.isInteger(op.qty) || op.qty < 0) return bad("I need a whole number of those.");
      return commit(s.cart.map((l) => (l.key === op.key ? { ...l, qty: op.qty } : l)));
    }
    case "size": {
      const l = s.cart.find((l) => l.key === op.key);
      if (!l?.size) return bad("Only pizzas come in sizes.");
      if (!SIZES.includes(op.size)) return bad("Pizzas come in small, medium and large.");
      return commit(s.cart.map((x) => (x === l ? { ...x, size: op.size } : x)));
    }
    case "extra": {
      const l = s.cart.find((l) => l.key === op.key);
      if (!l?.size) return bad("Extras only go on pizzas.");
      if (!extraById(op.extra)) return bad("We don't have that extra.");
      const extras = l.extras.filter((e) => e !== op.extra);
      if (op.on) extras.push(op.extra);
      return commit(s.cart.map((x) => (x === l ? { ...x, extras: extras.sort() } : x)));
    }
    case "remove":
      if (!s.cart.some((l) => l.id === op.id)) return bad(`There's no ${itemById(op.id)?.name.toLowerCase() ?? "such item"} in your order.`);
      return commit(s.cart.filter((l) => l.id !== op.id));
    case "spot": {
      const spot = SPOTS.find((p) => p.id === op.id);
      return spot ? { state: { ...s, spot: { id: spot.id, label: spot.label, at: spot.at } } } : bad("I can't deliver there yet.");
    }
    case "clear":
      return { state: { ...s, cart: [], pending: null } };
  }
}

export function summary(s: State) {
  if (!s.cart.length) return "Your order is empty.";
  return `That's ${cartText(s.cart)}, ${money(total(s.cart))}.`;
}
