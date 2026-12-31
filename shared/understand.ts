// Understands an order without any AI service, so the app always works.
// It is also the backup when the Mastra agent has no key or fails.
import { EXTRAS, MENU, SIZES, type Size, itemById } from "./menu";
import { type Op, type State, applyOp, summary, cartText, list } from "./cart";
import { SPOTS } from "./streets";

export type Intent = "none" | "checkout" | "status" | "cancel";
const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2 };
const NEG = new Set(["remove", "without", "no", "cancel", "drop", "delete", "minus", "swap", "replace", "lose"]);
const POS = new Set(["add", "also", "plus", "want", "get", "with", "for", "instead", "have", "but", "like"]);

export const normal = (t: string) =>
  " " + t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim() + " ";

const phrases = (xs: { id: string; aliases: string[] }[]) =>
  xs.flatMap((x) => x.aliases.map((a) => ({ id: x.id, words: a.split(" ") }))).sort((a, b) => b.words.length - a.words.length);
const ITEMS = phrases(MENU.map((m) => (m.kind === "pizza" ? { id: m.id, aliases: m.aliases.flatMap((a) => [a, a.replace(/pizza$/, "pizzas")]) } : m)));
const EXTRA = phrases(EXTRAS);
const at = (ws: string[], i: number, ps: { id: string; words: string[] }[]) => ps.find((p) => p.words.every((w, k) => ws[i + k] === w));

export function understand(text: string, start: State): { state: State; intent: Intent; reply: string } {
  let s = start, t = normal(text.slice(0, 400));
  const said: string[] = [], did: string[] = [];
  const run = (op: Op) => { const r = applyOp(s, op); if (r.problem) said.push(r.problem); else did.push(op.t); s = r.state; return !r.problem; };
  const end = (intent: Intent, reply: string) => ({ state: s, intent, reply });

  const holdOff = / (dont|do not|not yet|wait|hold on) /.test(t);
  if (/ (where|status|how long|when|eta|track|code) /.test(t) && !at(t.trim().split(" "), 0, ITEMS)) return end("status", s.cart.length ? summary(s) : "You haven't ordered yet. What would you like?");
  if (/ (menu|what do you have|what have you got|options) /.test(t))
    return end("none", `We have ${list(MENU.map((m) => m.name.replace(/^(?!BBQ|Jollof|Sobolo)./, (c) => c.toLowerCase())))}. Pizzas come in small, medium and large, and you can add ${list(EXTRAS.map((e) => e.name))}.`);
  if (/ (cancel|stop) (the |my |that |this )?(whole |entire )?order /.test(t) && !holdOff) return end("cancel", "Okay, I cleared your order.");
  if (/ (start over|start again|clear|remove everything|empty (my |the )?(order|cart)) /.test(t) && !holdOff) { run({ t: "clear" }); return end("none", "Cleared. What would you like?"); }

  // Take the place out first, so "Union Square" never reads as food.
  const spot = SPOTS.flatMap((p) => p.aliases.map((a) => ({ p, a }))).sort((x, y) => y.a.length - x.a.length).find(({ a }) => t.includes(` ${a} `));
  if (spot) { run({ t: "spot", id: spot.p.id }); t = t.replace(` ${spot.a} `, " "); }

  const checkout = !holdOff && / (thats (it|all|everything)|(place|submit|confirm|send) (the |my |this )?(order|it)|check ?out|order it|go ahead|im done|yes|yep|yeah|that is (it|all)) /.test(t);
  const ws = t.replace(/ (thats|that is) (it|all|everything) /, " ").trim().split(" ").filter(Boolean);
  const tweak = /^(please )?(actually )?(can you )?(make|change) (it|that|them|the) /.test(t.trim() + " ");

  let neg = false, qty: number | undefined, size: Size | undefined, extras: string[] = [], last: string | null = null, bare = false;
  const lastPizza = () => [...s.cart].reverse().find((l) => l.size);
  for (let i = 0; i < ws.length; ) {
    const w = ws[i];
    const item = at(ws, i, ITEMS);
    if (item) {
      if (neg) run({ t: "remove", id: item.id });
      else if (tweak && s.cart.some((l) => l.id === item.id)) last = s.cart.find((l) => l.id === item.id)!.key;
      else {
        const pizza = itemById(item.id)!.kind === "pizza", from = pizza ? s.pending : null, before = s.cart;
        if (run({ t: "add", id: item.id, qty: qty ?? from?.qty ?? 1, size: size ?? from?.size, extras })) last = (s.cart.find((l) => { const b = before.find((x) => x.key === l.key); return !b || b.qty !== l.qty; }) ?? s.cart[s.cart.length - 1]).key;
        qty = undefined; size = undefined; extras = [];
      }
      i += item.words.length; continue;
    }
    const extra = at(ws, i, EXTRA);
    if (extra) {
      const target = s.cart.find((l) => l.key === last && l.size) ?? (ws.slice(i).some((_, k) => at(ws, i + k, ITEMS)) && !neg ? undefined : lastPizza());
      if (target) {
        const i0 = s.cart.indexOf(target);
        if (neg && !target.extras.includes(extra.id)) said.push(`That pizza has no ${EXTRAS.find((e) => e.id === extra.id)!.name}.`);
        else if (run({ t: "extra", key: target.key, extra: extra.id, on: !neg })) last = s.cart[Math.min(i0, s.cart.length - 1)].key;
      } else if (!neg) extras.push(extra.id);
      else said.push("There's no pizza in your order yet.");
      i += extra.words.length; continue;
    }
    if (w === "take" && (ws[i + 1] === "off" || ws[i + 1] === "out" || ws[i + 1] === "away")) { neg = true; i += 2; continue; }
    if (NEG.has(w)) neg = true;
    else if (POS.has(w) || (w === "to" && neg)) neg = false;
    else if ((SIZES as string[]).includes(w)) {
      const target = s.cart.find((l) => l.key === last && l.size) ?? (tweak ? lastPizza() : undefined);
      const more = ws.slice(i + 1).some((x, k) => at(ws, i + 1 + k, ITEMS) || /^pizzas?$/.test(x));
      if (target && !more) { const i0 = s.cart.indexOf(target); if (run({ t: "size", key: target.key, size: w as Size })) last = s.cart[Math.min(i0, s.cart.length - 1)].key; }
      else size = w as Size;
    } else if (w in NUM || /^\d{1,2}$/.test(w)) {
      if (!(w === "a" && ws[i + 1] === "couple")) {
        const n = NUM[w] ?? Number(w), article = w === "a" || w === "an";
        const target = s.cart.find((l) => l.key === last) ?? s.cart[s.cart.length - 1];
        const more = ws.slice(i + 1).some((x, k) => at(ws, i + 1 + k, ITEMS) || /^pizzas?$/.test(x));
        if (tweak && !article && target && !more) run({ t: "qty", key: target.key, qty: n });
        else qty = n;
      }
    } else if (/^pizzas?$/.test(w) && !neg) {
      if (last && !(qty || size)) { /* "make the pizza large" */ } else bare = !tweak;
      if (bare) s = { ...s, pending: { qty: qty ?? 1, size } };
      if (bare) { qty = undefined; size = undefined; }
    }
    i++;
  }
  // "large" on its own answers "which pizza?" halfway, so keep it.
  if (s.pending && size) s = { ...s, pending: { ...s.pending, size } };

  const problems = said.join(" ");
  if (s.pending && bare) return end("none", [problems, `Which pizza? We have ${list(MENU.filter((m) => m.kind === "pizza").map((m) => m.name.replace(" pizza", "")))}.`].filter(Boolean).join(" "));
  if (checkout && !problems) return end("checkout", "");
  if (did.length) {
    const where = s.spot ? `It goes to ${s.spot.label}. Say "place order" when you're ready.` : s.cart.length ? "Where should it go?" : "";
    const what = did.every((d) => d === "spot") && !s.cart.length ? `I'll deliver to ${s.spot!.label}. What would you like?` : [summary(s), where].filter(Boolean).join(" ");
    return end("none", [problems, what].filter(Boolean).join(" "));
  }
  if (problems) return end("none", problems);
  if (/ (hi|hello|hey|good (morning|afternoon|evening)) /.test(t)) return end("none", "Hi! Tell me what you'd like, such as a large pepperoni pizza and two colas.");
  if (holdOff) return end("none", s.cart.length ? `Okay, I'll wait. So far you have ${cartText(s.cart)}.` : "Okay, I'll wait.");
  return end("none", 'I didn\'t catch any food or place there. Try "a large pepperoni pizza to Union Square", or say "menu".');
}
