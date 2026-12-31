import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();
// Lets a chat bot (such as a Mastra agent on Telegram) order for someone:
//   POST /say  {"customer": "<chat id>", "text": "large pepperoni to Union Square"}
//   Authorization: Bearer <BOT_SECRET>
http.route({
  path: "/say", method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = process.env.BOT_SECRET;
    if (!secret || req.headers.get("Authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
    const b = (await req.json().catch(() => null)) as { customer?: unknown; text?: unknown } | null;
    if (typeof b?.customer !== "string" || !b.customer || b.customer.length > 40 || typeof b.text !== "string" || !b.text.trim()) return Response.json({ error: "Send customer and text." }, { status: 400 });
    // The secret is mixed in, so nobody can guess a customer's session from their chat id.
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret + ":" + b.customer));
    const sid = "bot-" + [...new Uint8Array(hash)].slice(0, 20).map((x) => x.toString(16).padStart(2, "0")).join("");
    return Response.json({ reply: await ctx.runMutation(internal.orders.relay, { sid, text: b.text }) });
  }),
});
export default http;
