// Ordering from Telegram, iMessage and other chat apps, through Photon. A chat
// gets the same kind of session a browser does, so the built-in rules, the agent,
// the limits and the pickup code all work the same way. Off until the PHOTON_*
// settings are added.
import { PhotonComponent } from "@photon-ai/convex";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { allow, hear } from "./orders";

export const photon: PhotonComponent = new PhotonComponent(components.photon, { onTurn: internal.chat.received });
export const tell = (ctx: MutationCtx, spaceId: string, text: string) => photon.sendMessage(ctx, { spaceId, content: { type: "text", format: "plain", text } });

const HELLO = 'Hi, this is Curb. Tell me what you\'d like and where, for example "large pepperoni pizza and two colas to Union Square". Then say "place order".';

export const received = internalMutation({
  args: { spaceId: v.string(), turnId: v.string(), messages: v.array(v.any()), carried: v.array(v.any()) },
  handler: async (ctx, a) => {
    const secret = process.env.PHOTON_WEBHOOK_SECRET, space = await photon.getSpace(ctx, { spaceId: a.spaceId });
    // One person, one order. In a group, answering every message would be a nuisance.
    if (secret && space?.kind !== "group") {
      for (const m of a.messages) {
        const text = m.content?.type === "text" && typeof m.content.text === "string" ? m.content.text.trim() : "";
        if (!text || /^\/(start|help)\b/.test(text)) { if ((text || /attachment|voice/.test(m.content?.type ?? "")) && (await allow(ctx, "hello:" + a.spaceId, 5, 60_000))) await tell(ctx, a.spaceId, text ? HELLO : "I can only read text here. " + HELLO); }
        else await hear(ctx, await chatSession("chat", secret, a.spaceId), text, a.spaceId);
      }
    }
    await photon.completeTurn(ctx, a);
  },
});

/** A session id for a chat. The secret is mixed in, so nobody can guess it from the chat's id. */
export async function chatSession(kind: "bot" | "chat", secret: string, chat: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret + ":" + chat));
  return kind + "-" + [...new Uint8Array(hash)].slice(0, 20).map((x) => x.toString(16).padStart(2, "0")).join("");
}
