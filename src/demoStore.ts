// The same app with everything kept in the page, for a preview that needs no server.
import { useEffect, useRef, useState } from "react";
import { EMPTY, applyOp, type State } from "../shared/cart";
import { arrivedText, makeOrder, phase, placedText, statusText, tryCode, type Order } from "../shared/order";
import { spotAt } from "../shared/streets";
import { understand } from "../shared/understand";
import type { Msg, Store } from "./store";

type Data = { state: State; order: (Order & { id: string }) | null; messages: Msg[] };

export function useStore(): Store {
  const ref = useRef<Data>({ state: EMPTY, order: null, messages: [] }), [, draw] = useState(0), timer = useRef<number>(undefined);
  const d = ref.current;
  const set = (p: Partial<Data>) => { Object.assign(ref.current, p); draw((n) => n + 1); };
  const add = (role: Msg["role"], text: string) => set({ messages: [...ref.current.messages, { id: String(ref.current.messages.length), role, text, at: Date.now() }] });
  const live = () => { const o = ref.current.order; return o && !o.shutAt && !o.cancelledAt ? o : null; };
  useEffect(() => () => clearTimeout(timer.current), []);
  const place = () => {
    if (live()) return live()!.placedAt > Date.now() - 5000 ? "" : "One order at a time. Pick this one up first.";
    const o = makeOrder(ref.current.state, Date.now(), String(Math.floor(1000 + Math.random() * 9000)));
    if ("problem" in o) return o.problem;
    set({ order: { ...o, id: String(o.placedAt) }, state: EMPTY });
    timer.current = window.setTimeout(() => { if (live()) add("app", arrivedText(o)); }, o.arriveAt - Date.now());
    return placedText(o);
  };
  const answer = (text: string) => {
    const r = understand(text, ref.current.state), o = live();
    if (r.intent === "status" && o) return statusText(o, Date.now());
    if (r.intent === "cancel" && o) {
      if (phase(o, Date.now()) !== "cooking") return "It has already left the kitchen, so I can't cancel it.";
      clearTimeout(timer.current); set({ order: { ...o, cancelledAt: Date.now() } }); return "Cancelled. Nothing left the kitchen.";
    }
    if (r.intent === "cancel") { set({ state: { ...ref.current.state, cart: [], pending: null } }); return r.reply; }
    set({ state: r.state });
    return r.intent === "checkout" ? place() : r.reply;
  };
  return {
    ready: true, ...d, thinking: false, skew: 0, brain: "built-in rules", assembly: false, shareable: false, telegram: null,
    say: async (text) => { if (!text.trim()) return; add("you", text.trim()); const t = answer(text); if (t) add("app", t); },
    edit: (key, qty) => { const r = applyOp(ref.current.state, { t: "qty", key, qty }); set({ state: r.state }); if (r.problem) add("app", r.problem); },
    pin: async (at) => { const spot = spotAt(at); if (spot) set({ state: { ...ref.current.state, spot } }); return !!spot; },
    checkout: async () => { const t = place(); if (t) add("app", t); },
    unlock: async (code) => { const o = ref.current.order; if (!o) return { ok: false, say: "No order yet." }; const r = tryCode(o, code, Date.now()); set({ order: { ...o, ...r.patch } }); return r; },
    shut: () => { const o = ref.current.order; if (o?.openedAt && !o.shutAt) set({ order: { ...o, shutAt: Date.now() } }); },
    voiceToken: async () => null,
  };
}
