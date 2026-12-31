import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const line = v.object({ key: v.string(), id: v.string(), size: v.optional(v.union(v.literal("small"), v.literal("medium"), v.literal("large"))), extras: v.array(v.string()), qty: v.number() });
export const spot = v.object({ id: v.string(), label: v.string(), at: v.array(v.number()) });

export default defineSchema({
  // sid is a random id kept in the customer's browser. Holding it is what makes an order yours.
  sessions: defineTable({ sid: v.string(), cart: v.array(line), spot: v.union(spot, v.null()), pending: v.union(v.object({ qty: v.number(), size: line.fields.size }), v.null()), orderId: v.optional(v.id("orders")), thinkingSince: v.optional(v.number()), chatId: v.optional(v.string()) }).index("by_sid", ["sid"]),
  messages: defineTable({ sid: v.string(), role: v.union(v.literal("you"), v.literal("app")), text: v.string(), by: v.optional(v.string()) }).index("by_sid", ["sid"]),
  orders: defineTable({
    lines: v.array(line), total: v.number(), spot, path: v.array(v.array(v.number())), meters: v.number(), doors: v.array(v.string()),
    code: v.string(), tries: v.number(), lockedUntil: v.number(), placedAt: v.number(), departAt: v.number(), arriveAt: v.number(),
    openedAt: v.optional(v.number()), shutAt: v.optional(v.number()), cancelledAt: v.optional(v.number()),
  }),
  limits: defineTable({ key: v.string(), start: v.number(), n: v.number() }).index("by_key", ["key"]),
});
