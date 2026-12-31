"use node";
// The Mastra agent. It can only change an order through the same checked
// operations the buttons use, so a confused model can't invent food or prices.
import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { v } from "convex/values";
import { z } from "zod";
import { internal } from "./_generated/api";
import { type ActionCtx, internalAction } from "./_generated/server";
import { type Op, summary } from "../shared/cart";
import { EXTRAS, MENU, money } from "../shared/menu";
import { SPOTS } from "../shared/streets";

const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as [string, ...string[]];
const size = z.enum(["small", "medium", "large"]);

function build(ctx: ActionCtx, sid: string, done: { last: string | null }) {
  const change = async (op: Op) => {
    const r: { problem: string | null; state: Parameters<typeof summary>[0] } = await ctx.runMutation(internal.orders.op, { sid, op });
    done.last = [r.problem, summary(r.state)].filter(Boolean).join(" ");
    return { problem: r.problem, order: summary(r.state), lines: r.state.cart, deliverTo: r.state.spot?.label ?? null };
  };
  const line = z.string().describe("The line's key, from the current order");
  const tools = {
    addItem: createTool({ id: "addItem", description: "Add a menu item to the order.", inputSchema: z.object({ id: z.enum(ids(MENU)), qty: z.number().int().min(1), size: size.optional().describe("Pizzas only"), extras: z.array(z.enum(ids(EXTRAS))).optional().describe("Pizzas only") }), execute: async (i) => change({ t: "add", ...i }) }),
    setQuantity: createTool({ id: "setQuantity", description: "Set how many of a line. 0 removes it.", inputSchema: z.object({ key: line, qty: z.number().int().min(0) }), execute: async (i) => change({ t: "qty", ...i }) }),
    setSize: createTool({ id: "setSize", description: "Change a pizza's size.", inputSchema: z.object({ key: line, size }), execute: async (i) => change({ t: "size", ...i }) }),
    setExtra: createTool({ id: "setExtra", description: "Add or take off a pizza extra.", inputSchema: z.object({ key: line, extra: z.enum(ids(EXTRAS)), on: z.boolean() }), execute: async (i) => change({ t: "extra", ...i }) }),
    setPlace: createTool({ id: "setPlace", description: "Set where to deliver.", inputSchema: z.object({ id: z.enum(ids(SPOTS)) }), execute: async (i) => change({ t: "spot", ...i }) }),
    placeOrder: createTool({ id: "placeOrder", description: "Place the order. Only when the customer clearly says they are finished.", inputSchema: z.object({}), execute: async () => {
      const result: string = await ctx.runMutation(internal.orders.placeFor, { sid });
      done.last = result;
      return { result };
    } }),
  };
  const url = process.env.ORDER_MODEL_URL, id = process.env.ORDER_MODEL!;
  return new Agent({
    id: "order-taker", name: "Order taker", tools,
    model: url ? { id: id as `${string}/${string}`, url, apiKey: process.env.ORDER_MODEL_KEY } : id,
    instructions: `You take food orders for a delivery vehicle in downtown San Francisco. Customers often speak, so expect speech-to-text mistakes.
Reply in one or two short, plain sentences that sound natural read aloud. No lists, markdown or emoji.
Change the order only with tools, and report what the tools return. Never invent items, prices, places, times or codes.
Ask when a pizza type or the delivery place is missing. If the size is missing, use medium and say so.
After placing an order, repeat the pickup code exactly as the tool gave it.
Menu: ${MENU.map((m) => `${m.id} (${m.name}, ${typeof m.price === "number" ? money(m.price) : Object.entries(m.price).map(([s, p]) => `${s} ${money(p)}`).join(", ")})`).join("; ")}.
Extras: ${EXTRAS.map((e) => `${e.id} (${e.name}, ${money(e.price)})`).join("; ")}.
Places: ${SPOTS.map((s) => `${s.id} (${s.label})`).join("; ")}. For anywhere else, ask them to tap the map.`,
  });
}

export const reply = internalAction({
  args: { sid: v.string(), text: v.string() },
  handler: async (ctx, { sid, text }) => {
    let out: string | null = null;
    const done = { last: null as string | null };
    try {
      const p = await ctx.runQuery(internal.orders.peek, { sid });
      const now = `Current order: ${JSON.stringify(p.state.cart)}. Deliver to: ${p.state.spot?.label ?? "not chosen"}. ${p.order ? "Order on its way: " + p.order : "No order on its way."}`;
      const r = await build(ctx, sid, done).generate(
        [{ role: "user", content: `${now}\n\nThe conversation so far:\n${p.recent.map((m) => `${m.role === "you" ? "Customer" : "You"}: ${m.text}`).join("\n")}\n\nReply to the customer's last message.` }],
        { maxSteps: 8, abortSignal: AbortSignal.timeout(25_000) },
      );
      out = r.text.trim().slice(0, 600) || null;
    } catch (e) { console.error("Agent failed, using the built-in rules:", e instanceof Error ? e.message : e); }
    // If the agent already changed the order, say so. Running the rules too would add the food twice.
    out ??= done.last;
    await ctx.runMutation(internal.orders.finish, { sid, text, reply: out });
  },
});
