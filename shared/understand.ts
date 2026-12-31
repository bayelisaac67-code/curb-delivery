// Understands an order without any AI service, so the app always works.
// It is also the backup when the Mastra agent has no key or fails.
import { EXTRAS, MENU, SIZES, type Size, itemById } from "./menu";
import { type Op, type State, applyOp, summary, cartText, list } from "./cart";
import { SPOTS } from "./streets";

export type Intent = "none" | "checkout" | "status" | "cancel";
const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100, couple: 2 };
// Words that carry no food or place, so they are never reported back as something we don't sell.
const PLAIN = new Set("i id im ill you your we us our me my mine it its that thats this these those them they he she the a an and or of on in at to for from by as is are be was am do does did dont not can could would will should may might let lets go so just only really very too also then now please thanks thank ok okay yes yeah yep no nope sure hi hello hey um uh er oh well maybe actually instead order ordering food drink drinks menu item items thing things something anything everything all both each every other another more extra less same usual size sizes small medium large big regular one ones few some bit lot lots little moment minute second while time today tonight tomorrow lunch dinner breakfast friend friends family people person delivery deliver delivered bring send sent drop pickup pick place placing checkout done finished ready what which who how when where why want wanted wanna need needs like love get gimme give grab take have has had make change add remove cancel swap replace pizza pizzas pie pies side sides portion portions plate plates bottle bottles can cans glass cup cups slice slices box total price cost right quick fast hot cold fresh nice good great best new wait hold hang stop start again there here with without plus minus but if".split(" "));
// "to eat", "to order" and so on are not places.
const DOING = new Set("order get have add remove change go be make place see know eat drink pick swap start take try buy share say tell do use ask cancel pay check start last".split(" "));
const NEG = new Set(["remove", "without", "no", "cancel", "drop", "delete", "minus", "swap", "replace", "lose"]);
const POS = new Set(["add", "also", "plus", "want", "get", "with", "for", "instead", "have", "but", "like"]);

export const normal = (t: string) =>
  " " + t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim() + " ";

const phrases = (xs: { id: string; aliases: string[] }[]) =>
  xs.flatMap((x) => x.aliases.map((a) => ({ id: x.id, words: a.split(" ") }))).sort((a, b) => b.words.length - a.words.length);
const ITEMS = phrases(MENU.map((m) => ({ id: m.id, aliases: [...new Set(m.aliases.flatMap((a) => (a.endsWith("s") || a.startsWith("bottles") ? [a] : [a, a + "s"])))] })));
const EXTRA = phrases(EXTRAS);
const at = (ws: string[], i: number, ps: { id: string; words: string[] }[]) => ps.find((p) => p.words.every((w, k) => ws[i + k] === w));

// Speech and quick typing bend long words, so "peperoni" still counts as "pepperoni".
const LONG = [...new Set([...ITEMS, ...EXTRA].flatMap((p) => p.words).concat(SPOTS.flatMap((p) => p.aliases.flatMap((a) => a.split(" ")))))].filter((w) => w.length >= 6);
function near(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max || a[0] !== b[0]) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, up, j) => [...next, j ? Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], []);
  return row[b.length] <= max;
}
const fix = (w: string) => (w.length < 5 || LONG.includes(w) || PLAIN.has(w) ? w : LONG.find((l) => near(w, l, w.length > 8 ? 2 : 1)) ?? w);
const count = (w: string | undefined) => (w === undefined ? undefined : Object.hasOwn(NUM, w) ? NUM[w] : (/^\d{1,4}$/.test(w) ? Number(w) : undefined));
const title = (t: string) => t.replace(/(^| )[a-z]/g, (c) => c.toUpperCase());

/** Reads "one large and one small" starting at word i. */
function sizesAt(ws: string[], i: number) {
  const parts: { qty: number; size: Size; end: number }[] = [];
  for (let j = i; ; ) {
    if (ws[j] === "and" || (!parts.length && ws[j] === "with")) j++;
    const n = count(ws[j]);
    if (n === undefined || !(SIZES as string[]).includes(ws[j + 1])) return parts;
    j += 2 + (/^ones?$/.test(ws[j + 2] ?? "") ? 1 : 0);
    parts.push({ qty: n, size: ws[j - (/^ones?$/.test(ws[j - 1]) ? 2 : 1)] as Size, end: j });
  }
}

/** A place we don't serve, as in "to Golden Gate Bridge". */
function elsewhere(t: string) {
  const m = / (?:deliver(?:ed)?|bring|send|drop|take) (?:it |this |that |them |everything )?(?:off )?(?:to|at) (.+)| to (.+)/.exec(t);
  const words = (m?.[1] ?? m?.[2] ?? "").trim().split(" ").filter(Boolean);
  if (words[0] === "the" || words[0] === "my") words.shift();
  const stop = words.findIndex((w, i) => /^(and|with|please|plus|then|for|thanks|but|place|thats)$/.test(w) || at(words, i, ITEMS) || at(words, i, EXTRA)), name = words.slice(0, stop < 0 ? 5 : Math.min(stop, 5));
  if (!name.length || DOING.has(name[0]) || (SIZES as string[]).includes(name[0]) || (name.length === 1 && (PLAIN.has(name[0]) && name[0] !== "me" || count(name[0]) !== undefined))) return null;
  return name.join(" ");
}
const PLACES = `I deliver around downtown San Francisco, to places like ${SPOTS.slice(0, 4).map((p) => p.label).join(", ")} and ${SPOTS[7].label}.`;

export function understand(text: string, start: State): { state: State; intent: Intent; reply: string } {
  let s = start, t = normal(text.slice(0, 400)).replace(/ n (?=\S)/g, " and ").replace(/ half (a )?dozen /g, " 6 ").replace(/ (a|one) (dozen|hundred) /g, " $2 ").replace(/ union sq /g, " union square ");
  t = " " + t.trim().split(" ").map(fix).join(" ") + " ";
  const said: string[] = [], did: string[] = [];
  const run = (op: Op) => { const r = applyOp(s, op); if (r.problem) said.push(r.problem); else did.push(op.t); s = r.state; return !r.problem; };
  const end = (intent: Intent, reply: string) => ({ state: s, intent, reply });

  const holdOff = / (dont|do not|not yet|wait|hold on) /.test(t);
  if (/ (where|status|how long|when|eta|track|code) /.test(t) && !at(t.trim().split(" "), 0, ITEMS)) return end("status", s.cart.length ? `You haven't placed it yet. ${summary(s)} Say "place order" when you're ready.` : "You haven't ordered yet. What would you like?");
  if (/ (menu|what do you have|what have you got|options) /.test(t))
    return end("none", `We have ${list(MENU.map((m) => m.name.replace(/^(?!BBQ|Jollof|Sobolo)./, (c) => c.toLowerCase())))}. Pizzas come in small, medium and large, and you can add ${list(EXTRAS.map((e) => e.name))}.`);
  if (/ (nuts?|allerg[a-z]*|gluten|vegan|halal|kosher|dairy|calories|ingredients) /.test(t)) return end("none", "This is a sample menu, so I have no allergy or ingredient details.");
  const names = t.trim().split(" "), food = names.some((_, i) => at(names, i, ITEMS) || at(names, i, EXTRA));
  if ((/ (cancel|stop) (the |my |that |this )?(whole |entire )?order /.test(t) || (/ (cancel|never ?mind|forget it|call it off) /.test(t) && !food)) && !/ (dont|do not) /.test(t)) return end("cancel", s.cart.length ? "Okay, I cleared your order." : "There's nothing to cancel. What would you like?");
  if (/ (start over|start again|clear|remove everything|empty (my |the )?(order|cart)) /.test(t) && !holdOff) { run({ t: "clear" }); return end("none", "Cleared. What would you like?"); }

  // Take the place out first, so "Union Square" never reads as food.
  const spot = SPOTS.flatMap((p) => p.aliases.map((a) => ({ p, a }))).sort((x, y) => y.a.length - x.a.length).find(({ a }) => t.includes(` ${a} `));
  if (spot) { run({ t: "spot", id: spot.p.id }); t = t.replace(` ${spot.a} `, " "); }
  const far = spot ? null : elsewhere(t);
  if (far) { t = t.replace(` ${far} `, " "); said.push(/^(me|here|house|home|place|apartment|flat|office|work|hotel|dorm|school|address|door)$/.test(far) ? PLACES : `I can't deliver to ${title(far)}. ${PLACES}`); }

  const finished = / (thats (it|all|everything)|(place|submit|confirm|send) (the |my |this )?(order|it)|check ?out|order it|go ahead|im done|that is (it|all)) /.test(t);
  // "How do I place the order?" and "did you place the order?" are questions, and "never" means no.
  const asking = / (how|why|did|have you|never|before) /.test(t);
  if (finished && asking && !food && !spot) return end("status", s.cart.length ? `You haven't placed it yet. ${summary(s)} Say "place order" when you're ready.` : "You haven't ordered yet. What would you like?");
  const ws = t.replace(/ (thats|that is) (it|all|everything) /, " ").trim().split(" ").filter(Boolean);
  const tweak = /^(please )?(actually )?(can you )?(make|change) (it|that|them|the|those) /.test(t.trim() + " ");

  let neg = false, qty: number | undefined, size: Size | undefined, extras: string[] = [], last: string | null = null, bare = false;
  const missing: string[] = [];
  const lastPizza = () => [...s.cart].reverse().find((l) => l.size);
  for (let i = 0; i < ws.length; ) {
    const w = ws[i];
    const item = at(ws, i, ITEMS);
    if (item) {
      const had = s.cart.find((l) => l.id === item.id);
      const rest = ws.slice(i + item.words.length), instead = tweak && /^(to|into|for)$/.test(rest[0] ?? "") && rest.some((_, k) => at(rest, k, ITEMS));
      if (instead && had) run({ t: "remove", id: item.id });
      else if (neg && had && had.key === last) said.push(`I can't make the ${itemById(item.id)!.name.replace(/^(?!BBQ)./, (c) => c.toLowerCase())} without that.${item.id === "margherita" ? "" : " The margherita is the plain one."}`);
      else if (neg) run({ t: "remove", id: item.id });
      else if (tweak && had) {
        last = had.key;
        if (qty !== undefined) { run({ t: "qty", key: had.key, qty }); qty = undefined; }
        if (size && had.size && run({ t: "size", key: last, size })) { last = [...s.cart].reverse().find((l) => l.id === had.id && l.size === size)!.key; size = undefined; }
      }
      else {
        const pizza = itemById(item.id)!.kind === "pizza", from = pizza ? s.pending : null, before = s.cart;
        if (run({ t: "add", id: item.id, qty: qty ?? from?.qty ?? 1, size: size ?? from?.size, extras })) last = (s.cart.find((l) => { const b = before.find((x) => x.key === l.key); return !b || b.qty !== l.qty; }) ?? s.cart[s.cart.length - 1]).key;
        // "Two pepperoni pizzas, one large and one small": share the two out by size.
        const parts = pizza && !size && qty ? sizesAt(ws, i + item.words.length) : [];
        if (parts.length && at(ws, parts[parts.length - 1].end, ITEMS)) parts.pop();
        const added = s.cart.find((l) => l.key === last);
        if (added && parts.length > 1 && parts.reduce((n, p) => n + p.qty, 0) === qty) {
          s = { ...s, cart: before };
          for (const p of parts) run({ t: "add", id: item.id, qty: p.qty, size: p.size, extras: added.extras });
          last = s.cart[s.cart.length - 1].key; i = parts[parts.length - 1].end - item.words.length;
        }
        qty = undefined; size = undefined; extras = [];
      }
      i += item.words.length; continue;
    }
    const extra = at(ws, i, EXTRA);
    if (extra) {
      const target = s.cart.find((l) => l.key === last && l.size) ?? (ws.slice(i).some((_, k) => at(ws, i + k, ITEMS)) && !neg ? undefined : lastPizza());
      if (target) {
        const i0 = s.cart.indexOf(target);
        if (neg && !target.extras.includes(extra.id)) { if (last !== target.key) said.push(`That pizza has no ${EXTRAS.find((e) => e.id === extra.id)!.name}.`); }
        else if (run({ t: "extra", key: target.key, extra: extra.id, on: !neg })) last = s.cart[Math.min(i0, s.cart.length - 1)].key;
      } else if (!neg) extras.push(extra.id);
      else said.push("There's no pizza in your order yet.");
      i += extra.words.length; continue;
    }
    // "One large and one small pepperoni" is two pizzas.
    const split = neg || tweak ? [] : sizesAt(ws, i), named = split.length > 1 ? at(ws, split[split.length - 1].end, ITEMS) : undefined;
    if (named && itemById(named.id)!.kind === "pizza") {
      for (const p of split) if (run({ t: "add", id: named.id, qty: p.qty, size: p.size, extras })) last = s.cart[s.cart.length - 1].key;
      extras = []; i = split[split.length - 1].end + named.words.length; continue;
    }
    if (w === "take" && (ws[i + 1] === "off" || ws[i + 1] === "out" || ws[i + 1] === "away")) { neg = true; i += 2; continue; }
    if (NEG.has(w) || (w === "hold" && ws[i + 1] !== "on")) neg = true;
    else if (POS.has(w) || (w === "to" && neg)) neg = false;
    else if ((SIZES as string[]).includes(w)) {
      const target = s.cart.find((l) => l.key === last && l.size) ?? (tweak ? lastPizza() : undefined);
      const more = ws.slice(i + 1).some((x, k) => at(ws, i + 1 + k, ITEMS) || /^pizzas?$/.test(x));
      if (target && !more) { const i0 = s.cart.indexOf(target); if (run({ t: "size", key: target.key, size: w as Size })) last = s.cart[Math.min(i0, s.cart.length - 1)].key; }
      else size = w as Size;
    } else if (count(w) !== undefined) {
      if (!(w === "a" && ws[i + 1] === "couple")) {
        const n = count(w)!, article = w === "a" || w === "an";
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
    // Something asked for that isn't on the menu: "and a burger", "add a sushi roll".
    if (!PLAIN.has(w) && !NEG.has(w) && !POS.has(w) && count(w) === undefined && /^(a|an|and|or|add|some|want|with|get|have|plus|order|the|also|of|gimme|me|need|like)$|^\d+$/.test(ws[i - 1] ?? "add") || (count(ws[i - 1]) !== undefined && !PLAIN.has(w) && !NEG.has(w) && count(w) === undefined)) {
      let j = i; while (j < ws.length && j < i + 3 && !PLAIN.has(ws[j]) && !NEG.has(ws[j]) && !POS.has(ws[j]) && count(ws[j]) === undefined && !at(ws, j, ITEMS) && !at(ws, j, EXTRA)) j++;
      const pizza = /^(pizzas?|pies?)$/.test(ws[j] ?? "");
      // "A tasty pepperoni" only describes the pizza, so let that pass.
      if (!at(ws, j, ITEMS) && !at(ws, j, EXTRA) && (i > 0 || pizza || j === ws.length && ws.length < 3 && !/ (hi|hello|hey|good) /.test(t))) { missing.push(ws.slice(i, j).join(" ") + (pizza ? " pizza" : "")); qty = undefined; if (pizza) { size = undefined; j++; } }
      i = Math.max(j, i + 1); continue;
    }
    i++;
  }
  if (missing.length && !did.length && !said.length && s.cart.length && !s.spot && missing.join(" ").length >= t.trim().length - 4) return end("none", `I don't know that place. ${PLACES} You can also tap the map.`);
  if (missing.length && (did.length || s.cart.length || missing.length < 3)) said.push(`Sorry, ${list(missing.map((m) => `"${m}"`))} ${missing.length > 1 ? "aren't" : "isn't"} on the menu.`);
  // "large" on its own answers "which pizza?" halfway, so keep it.
  if (s.pending && size) s = { ...s, pending: { ...s.pending, size } };

  const problems = said.join(" ");
  if (s.pending && bare) return end("none", [problems, `Which pizza? We have ${list(MENU.filter((m) => m.kind === "pizza").map((m) => m.name.replace(" pizza", "")))}.`].filter(Boolean).join(" "));
  // A plain "yes" places the order, but "yes, add wings" only adds the wings.
  const checkout = !holdOff && !asking && (finished || (/ (yes|yep|yeah) /.test(t) && !did.length));
  if (checkout && !problems) return end("checkout", "");
  if (did.length) {
    const where = s.spot ? `It goes to ${s.spot.label}. Say "place order" when you're ready.` : s.cart.length ? "Where should it go?" : "";
    const what = did.every((d) => d === "spot") && !s.cart.length ? `I'll deliver to ${s.spot!.label}. What would you like?` : [summary(s), where].filter(Boolean).join(" ");
    return end("none", [problems, what].filter(Boolean).join(" "));
  }
  if (problems) return end("none", problems);
  if (/ (hi|hello|hey|good (morning|afternoon|evening)) /.test(t)) return end("none", "Hi! Tell me what you'd like, such as a large pepperoni pizza and two colas.");
  if (holdOff) return end("none", s.cart.length ? `Okay, I'll wait. So far you have ${cartText(s.cart)}.` : "Okay, I'll wait.");
  if (s.cart.length && !s.spot) return end("none", `I don't know that place. ${PLACES} You can also tap the map.`);
  return end("none", 'I didn\'t catch any food or place there. Try "a large pepperoni pizza to Union Square", or say "menu".');
}
