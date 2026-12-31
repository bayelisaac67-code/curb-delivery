import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { EMPTY } from "../shared/cart";
import type { Order } from "../shared/order";
import type { Store, Vehicle } from "./store";

function sessionId() {
  const make = () => crypto.randomUUID();
  try { const had = localStorage.getItem("curb-session"); if (had) return had; const id = make(); localStorage.setItem("curb-session", id); return id; } catch { return make(); }
}
const sid = sessionId();

export function useSkew() {
  const clock = useMutation(api.orders.clock), [skew, set] = useState(0);
  useEffect(() => { const t0 = Date.now(); clock({}).then((s) => set(s - (t0 + Date.now()) / 2)).catch(() => {}); }, [clock]);
  return skew;
}

export function useStore(): Store {
  const d = useQuery(api.orders.get, { sid }), skew = useSkew();
  const send = useMutation(api.orders.send), edit = useMutation(api.orders.edit), pin = useMutation(api.orders.pin), checkout = useMutation(api.orders.checkout);
  const unlock = useMutation(api.orders.unlock), shut = useMutation(api.orders.shut), token = useAction(api.voice.token);
  const id = d?.order?._id;
  return {
    ready: !!d, state: d?.state ?? EMPTY, order: d?.order ? { ...(d.order as unknown as Order), id: d.order._id } : null,
    messages: (d?.messages ?? []).map((m) => ({ id: m._id, role: m.role, text: m.text, at: m._creationTime })), thinking: !!d?.thinkingSince && Date.now() + skew - d.thinkingSince < 40_000,
    skew, brain: d?.agent ? "Mastra agent" : "built-in rules", assembly: !!d?.voice, shareable: true, telegram: d?.telegram ?? null,
    say: (text) => send({ sid, text }), edit: (key, qty) => void edit({ sid, key, qty }), pin: (at) => pin({ sid, at }), checkout: () => checkout({ sid }),
    unlock: async (code) => (id ? unlock({ orderId: id, code }) : { ok: false, say: "No order yet." }), shut: () => void (id && shut({ orderId: id })), voiceToken: () => token({ sid }),
  };
}

export function useVehicle(orderId: string) {
  const o = useQuery(api.orders.vehicle, { orderId }), skew = useSkew(), unlock = useMutation(api.orders.unlock), shut = useMutation(api.orders.shut);
  return { loading: o === undefined, order: o ? ({ ...o, id: o._id } as unknown as Vehicle) : null, skew, unlock: (code: string) => unlock({ orderId, code }), shut: () => void shut({ orderId }) };
}
