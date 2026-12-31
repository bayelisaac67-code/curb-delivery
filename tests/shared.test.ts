import { describe, expect, test } from "vitest";
import { EMPTY, applyOp, cartText, total, type State } from "../shared/cart";
import { understand } from "../shared/understand";
import { MAP, SPOTS, KITCHEN, along, meters, route, spotAt } from "../shared/streets";
import { doorsFor, makeOrder, phase, tryCode, type Order } from "../shared/order";

const talk = (...lines: string[]) => lines.reduce<{ state: State; intent: string; reply: string }>((r, l) => understand(l, r.state), { state: EMPTY, intent: "none", reply: "" });
const cart = (...l: string[]) => cartText(talk(...l).state.cart);

describe("understanding orders", () => {
  test.each([
    [["large pepperoni pizza"], "1 large pepperoni pizza"],
    [["Can I get two large pepperoni pizzas, a coke and garlic bread please?"], "2 large pepperoni pizzas, 1 cola and 1 portion of garlic bread"],
    [["a small veggie pizza with mushrooms and olives and 3 waters"], "1 small veggie pizza with mushrooms and olives and 3 waters"],
    [["pepperoni pizza", "make it large"], "1 large pepperoni pizza"],
    [["pepperoni pizza", "make it a large"], "1 large pepperoni pizza"],
    [["jollof rice", "make it two"], "2 portions of jollof rice"],
    [["pepperoni pizza and a coke", "remove the coke"], "1 medium pepperoni pizza"],
    [["pepperoni pizza with onions", "no onions"], "1 medium pepperoni pizza"],
    [["pepperoni and wings", "swap the wings for jollof"], "1 medium pepperoni pizza and 1 portion of jollof rice"],
    [["a large pizza", "margherita"], "1 large margherita pizza"],
    [["a pizza", "bbq chicken, large"], "1 large BBQ chicken pizza"],
    [["large pepperoni and a small margherita"], "1 large pepperoni pizza and 1 small margherita pizza"],
    [["add a couple of cokes"], "2 colas"],
    [["pepperoni pizza", "add mushrooms"], "1 medium pepperoni pizza with mushrooms"],
    [["mushroom and olive veggie pizza"], "1 medium veggie pizza with mushrooms and olives"],
    [["pepperoni pizza", "with jalapeños"], "1 medium pepperoni pizza with jalapeños"],
    [["pepperoni pizza, two colas", "start over"], ""],
    [["gimme 3 pepperonis n a coke", "actually make that 2 pepperonis"], "2 medium pepperoni pizzas and 1 cola"],
    [["two pepperoni pizzas, one large and one small"], "1 large pepperoni pizza and 1 small pepperoni pizza"],
    [["one large and one small pepperoni and a coke"], "1 large pepperoni pizza, 1 small pepperoni pizza and 1 cola"],
    [["two pepperoni pizzas and one large margherita"], "2 medium pepperoni pizzas and 1 large margherita pizza"],
    [["peperoni pizza and some galic bread"], "1 medium pepperoni pizza and 1 portion of garlic bread"],
    [["pepperoni and wings", "change the wings to jollof"], "1 medium pepperoni pizza and 1 portion of jollof rice"],
    [["a large pepperoni pizza without the pepperoni"], "1 large pepperoni pizza"],
    [["half a dozen waters"], "6 waters"],
    [["100 jollof rice"], ""],
    [["pepperoni pizza and a coke", "make the pizza large"], "1 large pepperoni pizza and 1 cola"],
  ])("%j", (lines, want) => expect(cart(...lines)).toBe(want));

  test("place and checkout", () => {
    const r = talk("large pepperoni pizza to union square, that's it");
    expect(r.state.spot).toEqual({ id: "union", label: "Union Square", at: SPOTS[0].at }); // the database refuses extra fields
    expect(r.intent).toBe("checkout");
    expect(talk("a coke", "place my order").intent).toBe("checkout");
  });
  test("never checks out when told not to", () => {
    expect(talk("a coke to city hall", "don't place the order yet").intent).toBe("none");
    expect(cart("a coke to city hall", "don't place the order yet")).toBe("1 cola");
  });
  test("a question or a yes with more food doesn't place the order", () => {
    for (const said of ["yes, add wings", "yeah and a large pepperoni pizza", "how do I place the order?", "did you place the order?", "never place the order", "before you place the order add wings"]) expect(talk("a coke to union square", said).intent, said).not.toBe("checkout");
    for (const said of ["yes", "yes please", "yes, place the order", "can you place the order", "add wings and place the order"]) expect(talk("a coke to union square", said).intent, said).toBe("checkout");
    expect(cart("a coke to union square", "yes, add wings")).toBe("1 cola and 1 portion of hot wings");
  });
  test("a word that is also part of JavaScript is not a number", () => expect(talk("constructor pizza").state.pending?.qty ?? 1).toBe(1));
  test("asks which pizza, and admits when it's lost", () => {
    expect(talk("two large pizzas").reply).toMatch(/Which pizza/);
    expect(talk("colourless green ideas").reply).toMatch(/didn't catch/);
  });
  test("says what it left out instead of dropping it", () => {
    expect(talk("a coke and a burger").reply).toMatch(/"burger" isn't on the menu.*1 cola/);
    expect(talk("a coke and a burger to union square, place order").intent).toBe("none");
    expect(talk("a hawaiian pizza").reply).toMatch(/"hawaiian pizza"/);
    expect(talk("a large pepperoni to Golden Gate Bridge").reply).toMatch(/can't deliver to Golden Gate Bridge/);
    expect(talk("a coke", "the ferry building").reply).toMatch(/don't know that place/);
    expect(talk("jollof for me and my friends to share, thanks").reply).not.toMatch(/menu|deliver around/);
  });
  test("cancel clears the order, but not when a food is named", () => {
    expect(talk("a coke", "cancel").intent).toBe("cancel");
    expect(cartText(talk("a coke and wings", "cancel the coke").state.cart)).toBe("1 portion of hot wings");
  });
  test("vehicle limits hold", () => {
    const r = talk("9 pepperoni pizzas");
    expect(r.state.cart).toEqual([]);
    expect(r.reply).toMatch(/up to 4 pizzas/);
  });
  test("prices", () => expect(total(talk("two large pepperoni pizzas with olives and a coke").state.cart)).toBe(2 * (1900 + 150) + 300));
  test("bad input from an agent is refused", () => {
    expect(applyOp(EMPTY, { t: "add", id: "caviar" }).problem).toBeTruthy();
    expect(applyOp(EMPTY, { t: "add", id: "cola", qty: -3 }).problem).toBeTruthy();
    expect(applyOp(EMPTY, { t: "add", id: "cola", qty: 1.5 }).problem).toBeTruthy();
  });
});

describe("streets", () => {
  test("every place is reachable, along real street segments", () => {
    const seg = new Set<string>();
    for (const e of MAP.edges) for (let i = 1; i < e.g.length; i++) { seg.add(e.g[i - 1] + ">" + e.g[i]); if (!e.one) seg.add(e.g[i] + ">" + e.g[i - 1]); }
    for (const s of SPOTS) {
      const r = route(KITCHEN.at, s.at);
      expect(r.meters, s.label).toBeGreaterThan(50);
      expect(r.meters, s.label).toBeLessThan(5000);
      for (let i = 1; i < r.path.length; i++) expect(seg.has(r.path[i - 1] + ">" + r.path[i]), s.label).toBe(true); // also proves one-ways are respected
      expect(meters(r.path[r.path.length - 1], s.at), s.label).toBeLessThan(200);
      expect(along(r.path, 1).at).toEqual(r.path[r.path.length - 1]);
    }
  });
  test("taps far away are refused", () => { expect(spotAt([-122.5, 37.7])).toBeNull(); expect(spotAt([-122.408, 37.785])?.label).toBeTruthy(); });
});

describe("pickup", () => {
  const o = makeOrder(talk("two pepperoni pizzas, wings and a coke to sfmoma").state, 1000, "4821") as Order;
  test("doors match the food", () => { expect(o.doors).toEqual(["P1", "P2", "H1", "C1"]); expect(doorsFor([])).toEqual([]); });
  test("phases follow the clock", () => expect([1000, o.departAt, o.arriveAt].map((n) => phase(o, n))).toEqual(["cooking", "driving", "arrived"]));
  test("the right code fails until it arrives, then opens", () => {
    expect(tryCode(o, "4821", o.arriveAt - 1).ok).toBe(false);
    expect(tryCode(o, "4821", o.arriveAt).patch.openedAt).toBe(o.arriveAt);
  });
  test("five wrong codes lock the keypad, even for the right code", () => {
    let x = o;
    for (let i = 0; i < 5; i++) x = { ...x, ...tryCode(x, "0000", o.arriveAt).patch };
    expect(tryCode(x, "4821", o.arriveAt + 1).ok).toBe(false);
    expect(tryCode(x, "4821", o.arriveAt + 60_000).ok).toBe(true);
  });
  test("no place, no order", () => expect(makeOrder(talk("a coke").state, 0, "1")).toHaveProperty("problem"));
});
