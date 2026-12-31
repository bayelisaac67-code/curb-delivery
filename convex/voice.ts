import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action } from "./_generated/server";

/** A one-minute AssemblyAI token, so the real key never reaches the browser. */
export const token = action({
  args: { sid: v.string() },
  handler: async (ctx, { sid }): Promise<string | null> => {
    const key = process.env.ASSEMBLYAI_API_KEY;
    if (!key || !(await ctx.runMutation(internal.orders.mayListen, { sid }))) return null;
    const r = await fetch("https://token.assemblyai.com/v1/token", { method: "POST", headers: { Authorization: key, "Content-Type": "application/json" }, body: JSON.stringify({ product: "streaming", expires_in_seconds: 60, max_session_duration_seconds: 120 }) });
    if (!r.ok) { console.error("AssemblyAI token failed:", r.status); return null; }
    return ((await r.json()) as { token: string }).token;
  },
});
