import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { type MutationCtx, type QueryCtx, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { EMPTY, applyOp, type Op, type State } from "../shared/cart";
import { arrivedText, makeOrder, phase, placedText, statusText, tryCode, type Order } from "../shared/order";
import { spotAt, type LngLat } from "../shared/streets";
import { understand } from "../shared/understand";
import { tell } from "./chat";

const asOrder = (o: Doc<"orders">) => o as unknown as Order;
const session = (ctx: QueryCtx, sid: string) => ctx.db.query("sessions").withIndex("by_sid", (q) => q.eq("sid", sid)).unique();
const stateOf = (s: Doc<"sessions"> | null): State => (s ? ({ cart: s.cart, spot: s.spot, pending: s.pending } as State) : EMPTY);

async function own(ctx: MutationCtx, sid: string) {
  if (sid.length < 20 || sid.length > 64) throw new ConvexError("Bad session.");
  const s = await session(ctx, sid);
  if (s) return s;
  return (await ctx.db.get(await ctx.db.insert("sessions", { sid, ...EMPTY })))!;
}
/** Saves a message. If the customer is ordering from a chat app, our side is sent there too. */
async function say(ctx: MutationCtx, sid: string, role: "you" | "app", text: string, by?: string) {
  if (!text) return;
  await ctx.db.insert("messages", { sid, role, text, by });
  const to = role === "app" ? (await session(ctx, sid))?.chatId : undefined;
  if (to) await tell(ctx, to, text);
}
const save = (ctx: MutationCtx, id: Id<"sessions">, s: State) => ctx.db.patch(id, { cart: s.cart, spot: s.spot, pending: s.pending });

/** Fixed-window limit. Returns false once the key is used up. */
export async function allow(ctx: MutationCtx, key: string, max: number, windowMs: number) {
  const now = Date.now(), row = await ctx.db.query("limits").withIndex("by_key", (q) => q.eq("key", key)).unique();
  if (!row) await ctx.db.insert("limits", { key, start: now, n: 1 });
  else if (now - row.start > windowMs) await ctx.db.patch(row._id, { start: now, n: 1 });
  else if (row.n >= max) return false;
  else await ctx.db.patch(row._id, { n: row.n + 1 });
  return true;
}

async function active(ctx: QueryCtx, s: Doc<"sessions"> | null) {
  const o = s?.orderId ? await ctx.db.get(s.orderId) : null;
  return o && !o.shutAt && !o.cancelledAt ? o : null;
}

async function place(ctx: MutationCtx, s: Doc<"sessions">, state: State) {
  const now = await active(ctx, s);
  // A second press of "Place order" is not a second order.
  if (now) return now.placedAt > Date.now() - 5000 ? "" : "One order at a time. Pick this one up first.";
  if (!(await allow(ctx, "orders:all", 2000, 86_400_000))) return "The demo has reached today's order limit. Try again tomorrow.";
  const o = makeOrder(state, Date.now(), String(Math.floor(1000 + Math.random() * 9000)));
  if ("problem" in o) return o.problem;
  const orderId = await ctx.db.insert("orders", o as never);
  await ctx.db.patch(s._id, { orderId, ...EMPTY });
  await ctx.scheduler.runAt(o.arriveAt, internal.orders.arrived, { orderId, sid: s.sid });
  const site = s.chatId && process.env.SITE_URL;
  return placedText(o) + (site ? ` Watch it here: ${site.replace(/\/$/, "")}/?vehicle=${orderId}` : "");
}

/** The built-in rules. Used when there is no AI key, or when the agent fails. */
async function byRules(ctx: MutationCtx, s: Doc<"sessions">, text: string) {
  const r = understand(text, stateOf(s)), o = await active(ctx, s);
  if (r.intent === "status" && o) return statusText(asOrder(o), Date.now());
  if (r.intent === "cancel" && o) {
    if (phase(asOrder(o), Date.now()) !== "cooking") return "It has already left the kitchen, so I can't cancel it.";
    await ctx.db.patch(o._id, { cancelledAt: Date.now() });
    return "Cancelled. Nothing left the kitchen.";
  }
  if (r.intent === "cancel") { await save(ctx, s._id, { ...stateOf(s), cart: [], pending: null }); return r.reply; }
  await save(ctx, s._id, r.state);
  return r.intent === "checkout" ? await place(ctx, s, r.state) : r.reply;
}

export const get = query({
  args: { sid: v.string() },
  handler: async (ctx, { sid }) => {
    const s = await session(ctx, sid), order = s?.orderId ? await ctx.db.get(s.orderId) : null;
    const messages = (await ctx.db.query("messages").withIndex("by_sid", (q) => q.eq("sid", sid)).order("desc").take(60)).reverse();
    return { state: stateOf(s), thinkingSince: s?.thinkingSince ?? 0, order, messages, agent: !!process.env.ORDER_MODEL, voice: !!process.env.ASSEMBLYAI_API_KEY, telegram: process.env.TELEGRAM_LINK ?? null };
  },
});

/** What the vehicle's own screen may know. The code never leaves the server here. */
export const vehicle = query({
  args: { orderId: v.string() },
  handler: async (ctx, a) => {
    const id = ctx.db.normalizeId("orders", a.orderId), o = id && (await ctx.db.get(id));
    if (!o) return null;
    const { code: _code, tries: _tries, lines: _lines, total: _total, ...rest } = o;
    return rest;
  },
});

/** Takes what a customer said, in the browser or a chat app, and answers it. */
export async function hear(ctx: MutationCtx, sid: string, said: string, chatId?: string) {
  const text = said.trim().slice(0, 400);
  let s = await own(ctx, sid);
  if (!text) return;
  if (chatId && s.chatId !== chatId) { await ctx.db.patch(s._id, { chatId }); s = { ...s, chatId }; }
  if (!(await allow(ctx, "say:" + sid, 25, 60_000))) {
    // Said once a minute, not once a message, so two bots can't keep answering each other.
    if (await allow(ctx, "slow:" + sid, 1, 60_000)) await say(ctx, sid, "app", "That's a lot of messages. Give me a minute.");
    return;
  }
  await say(ctx, sid, "you", text);
  if (Date.now() - (s.thinkingSince ?? 0) < 40_000) { await say(ctx, sid, "app", "One moment, I'm still on your last message."); return; }
  if (process.env.ORDER_MODEL && (await allow(ctx, "agent:all", 1500, 86_400_000))) {
    await ctx.db.patch(s._id, { thinkingSince: Date.now() });
    await ctx.scheduler.runAfter(0, internal.agent.reply, { sid, text });
    return;
  }
  await say(ctx, sid, "app", await byRules(ctx, s, text), "rules");
}

export const send = mutation({
  args: { sid: v.string(), text: v.string() },
  handler: (ctx, a) => hear(ctx, a.sid, a.text),
});

export const edit = mutation({
  args: { sid: v.string(), key: v.string(), qty: v.number() },
  handler: async (ctx, a) => {
    const s = await own(ctx, a.sid), r = applyOp(stateOf(s), { t: "qty", key: a.key, qty: a.qty });
    if (r.problem) await say(ctx, a.sid, "app", r.problem);
    await save(ctx, s._id, r.state);
  },
});

export const pin = mutation({
  args: { sid: v.string(), at: v.array(v.number()) },
  handler: async (ctx, a) => {
    const s = await own(ctx, a.sid), spot = a.at.length === 2 ? spotAt(a.at as LngLat) : null;
    if (spot) await ctx.db.patch(s._id, { spot });
    return !!spot;
  },
});

export const checkout = mutation({
  args: { sid: v.string() },
  handler: async (ctx, { sid }) => { const s = await own(ctx, sid); await say(ctx, sid, "app", await place(ctx, s, stateOf(s))); },
});

export const unlock = mutation({
  args: { orderId: v.string(), code: v.string() },
  handler: async (ctx, a) => {
    const id = ctx.db.normalizeId("orders", a.orderId), o = id && (await ctx.db.get(id));
    if (!o) return { ok: false, say: "No order for this vehicle." };
    const r = tryCode(asOrder(o), a.code, Date.now());
    await ctx.db.patch(o._id, r.patch);
    return { ok: r.ok, say: r.say };
  },
});

export const shut = mutation({
  args: { orderId: v.string() },
  handler: async (ctx, a) => {
    const id = ctx.db.normalizeId("orders", a.orderId), o = id && (await ctx.db.get(id));
    if (o && phase(asOrder(o), Date.now()) === "open") await ctx.db.patch(o._id, { shutAt: Date.now() });
  },
});

export const clock = mutation({ args: {}, handler: async () => Date.now() });

export const arrived = internalMutation({
  args: { orderId: v.id("orders"), sid: v.string() },
  handler: async (ctx, a) => { const o = await ctx.db.get(a.orderId); if (o && !o.cancelledAt && !o.openedAt) await say(ctx, a.sid, "app", arrivedText(asOrder(o))); },
});

// Used by the Mastra agent and by the Telegram bridge.
export const peek = internalQuery({
  args: { sid: v.string() },
  handler: async (ctx, { sid }) => {
    const s = await session(ctx, sid), o = await active(ctx, s);
    const recent = (await ctx.db.query("messages").withIndex("by_sid", (q) => q.eq("sid", sid)).order("desc").take(12)).reverse().map((m) => ({ role: m.role, text: m.text }));
    return { state: stateOf(s), order: o ? statusText(asOrder(o), Date.now()) : null, recent };
  },
});
export const op = internalMutation({
  args: { sid: v.string(), op: v.any() },
  handler: async (ctx, a) => { const s = await own(ctx, a.sid), r = applyOp(stateOf(s), a.op as Op); await save(ctx, s._id, r.state); return { problem: r.problem ?? null, state: r.state }; },
});
export const placeFor = internalMutation({ args: { sid: v.string() }, handler: async (ctx, { sid }) => { const s = await own(ctx, sid); return await place(ctx, s, stateOf(s)); } });
export const finish = internalMutation({
  args: { sid: v.string(), text: v.string(), reply: v.union(v.string(), v.null()) },
  handler: async (ctx, a) => {
    const s = await own(ctx, a.sid);
    await ctx.db.patch(s._id, { thinkingSince: 0 });
    await say(ctx, a.sid, "app", a.reply ?? (await byRules(ctx, s, a.text)), a.reply ? "agent" : "rules");
  },
});
export const relay = internalMutation({
  args: { sid: v.string(), text: v.string() },
  handler: async (ctx, a) => {
    const s = await own(ctx, a.sid), text = a.text.trim().slice(0, 400);
    if (!(await allow(ctx, "say:" + a.sid, 25, 60_000))) return "That's a lot of messages. Give me a minute.";
    await say(ctx, a.sid, "you", text);
    const reply = await byRules(ctx, s, text);
    await say(ctx, a.sid, "app", reply, "rules");
    return reply;
  },
});
export const mayListen = internalMutation({
  args: { sid: v.string() },
  handler: async (ctx, { sid }) => { await own(ctx, sid); return (await allow(ctx, "voice:" + sid, 10, 600_000)) && (await allow(ctx, "voice:all", 300, 86_400_000)); },
});
