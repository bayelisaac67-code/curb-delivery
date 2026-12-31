/// <reference types="vite/client" />
// @vitest-environment edge-runtime
import photonTest from "@photon-ai/convex/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { components } from "../convex/_generated/api";
import schema from "../convex/schema";

const SECRET = "whsec_" + btoa("a-signing-secret-for-tests"), SPACE = "space-1";

function start() {
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  photonTest.register(t);
  let n = 0;
  const text = async (said: string, o: { secret?: string; id?: string; kind?: string } = {}) => {
    const id = o.id ?? `m${n++}`, at = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ apiVersion: "2026-07-01", type: "message.received", data: { object: { id, platform: "telegram", space: { id: SPACE, kind: o.kind ?? "direct" }, receivedBy: { id: "agent-1" }, content: { type: "text", text: said } } } });
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob((o.secret ?? SECRET).slice(6)), (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = "v1," + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${at}.${body}`)))));
    const r = await t.fetch("/photon/webhook", { method: "POST", body, headers: { "content-type": "application/json", "webhook-id": id, "webhook-timestamp": at, "webhook-signature": sig } });
    for (let i = 0; i < 6; i++) { vi.advanceTimersByTime(20); await t.finishInProgressScheduledFunctions(); }
    return r.status;
  };
  const replies = () => t.run(async (ctx) => (await ctx.db.query("messages").collect()).filter((m) => m.role === "app").map((m) => m.text));
  return { t, text, replies };
}
beforeEach(() => { vi.useFakeTimers(); vi.stubEnv("PHOTON_WEBHOOK_SECRET", SECRET); vi.stubEnv("PHOTON_PROJECT_ID", "pho_prj_test"); vi.stubEnv("PHOTON_API_KEY", "test"); vi.stubGlobal("fetch", async () => Response.json({ id: "sent" })); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("an order from a chat gets a code, and every reply goes back to that chat", async () => {
  const { t, text, replies } = start();
  expect(await text("large pepperoni pizza to Union Square")).toBe(200);
  await text("place order");
  const said = await replies();
  expect(said).toHaveLength(2);
  expect(said[1]).toMatch(/pickup code is \d{4}/);
  const queued = await t.query(components.photon.outbox.list, { spaceId: SPACE });
  expect(queued).toHaveLength(2);
});
test("a forged message is refused and changes nothing", async () => {
  const { text, replies } = start();
  expect(await text("large pepperoni pizza", { secret: "whsec_" + btoa("some-other-secret") })).toBe(401);
  expect(await replies()).toEqual([]);
});
test("the same message delivered twice adds the food once", async () => {
  const { t, text } = start();
  await text("two colas", { id: "same" }); await text("two colas", { id: "same" });
  expect(await t.run(async (ctx) => (await ctx.db.query("sessions").first())?.cart.map((l) => l.qty))).toEqual([2]);
});
test("a flood of messages gets a few answers, not one each", async () => {
  const { t, text, replies } = start();
  const sent = async () => (await t.query(components.photon.outbox.list, { spaceId: SPACE, limit: 200 })).length;
  for (let i = 0; i < 10; i++) await text("/start");
  expect(await sent()).toBe(5);
  for (let i = 0; i < 35; i++) await text("a cola");
  expect((await replies()).filter((r) => /lot of messages/.test(r))).toHaveLength(1);
  expect(await sent()).toBe(5 + 25 + 1);
});
test("group chats are left alone", async () => {
  const { text, replies } = start();
  await text("a pizza", { kind: "group" });
  expect(await replies()).toEqual([]);
});
test("saying /start gets a greeting and no order", async () => {
  const { t, text, replies } = start();
  await text("/start");
  expect(await replies()).toEqual([]);
  expect(await t.query(components.photon.outbox.list, { spaceId: SPACE })).toHaveLength(1);
});
