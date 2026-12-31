import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { chatSession, photon } from "./chat";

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
    const sid = await chatSession("bot", secret, b.customer);
    return Response.json({ reply: await ctx.runMutation(internal.orders.relay, { sid, text: b.text }) });
  }),
});
photon.registerRoutes(http); // POST /photon/webhook, checked against Photon's signature
export default http;
