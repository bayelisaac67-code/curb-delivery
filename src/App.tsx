import { useEffect, useRef, useState } from "react";
import { cartText, lineName, linePrice, total } from "../shared/cart";
import { MENU, money } from "../shared/menu";
import { METERS_PER_SECOND, SPEEDUP, type Order, minutes, phase } from "../shared/order";
import type { LngLat } from "../shared/streets";
import { StreetMap } from "./Map";
import type { Store } from "./store";
import { Vehicle, doorText } from "./Vehicle";
import { speak, useVoice } from "./voice";

export function useNow(skew: number, busy: boolean) {
  const [now, set] = useState(() => Date.now() + skew);
  useEffect(() => { set(Date.now() + skew); if (!busy) return; const t = setInterval(() => set(Date.now() + skew), 60); return () => clearInterval(t); }, [skew, busy]);
  return now;
}
export const progress = (o: Pick<Order, "departAt" | "arriveAt">, now: number) => Math.min(1, Math.max(0, (now - o.departAt) / (o.arriveAt - o.departAt)));
const HINTS = ["A large pepperoni pizza and two colas", "Jollof rice and a sobolo to SFMOMA", "What's on the menu?"];

export default function App({ store: s }: { store: Store }) {
  const o = s.order && !s.order.cancelledAt ? s.order : null;
  const now = useNow(s.skew, !!o && !o.shutAt), ph = o ? phase(o, now) : undefined, live = !!o && ph !== "done";
  const [text, setText] = useState(""), [note, setNote] = useState(""), aloud = useRef(false), end = useRef<HTMLDivElement>(null);
  const voice = useVoice(s.assembly, s.voiceToken, (t) => { aloud.current = true; tell(s.say(t)); });
  const tell = (p: Promise<unknown>) => { setNote(""); p.catch(() => setNote("That didn't go through. Try again.")); };
  const last = s.messages[s.messages.length - 1];
  useEffect(() => {
    const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight;
    if (last?.role === "app" && aloud.current) speak(last.text);
  }, [last?.id, s.thinking]);
  // On a phone the map sits above the chat, so bring it into view when the trip starts.
  useEffect(() => { if (live && innerWidth <= 820) scrollTo({ top: 0, behavior: "smooth" }); }, [o?.id, ph === "arrived"]);
  const send = (t: string) => { if (!t.trim()) return; aloud.current = false; tell(s.say(t)); setText(""); };
  const pick = async (at: LngLat) => setNote((await s.pin(at)) ? "" : "That's outside the delivery area.");
  const { cart, spot } = s.state;
  const left = o && ph === "driving" ? Math.max(1, Math.round(((o.arriveAt - now) * SPEEDUP) / 60000)) : 0;
  const headline = !live ? (spot ? `Delivering to ${spot.label}` : "Tap the map to choose where it stops") : { cooking: "Packing your order", driving: `${left} min to ${o!.spot.label}`, arrived: `It's here, at ${o!.spot.label}`, open: "Doors open", done: "", cancelled: "" }[ph!];

  return (
    <main>
      <section className="talk" aria-label="Order">
        <header><h1>Curb</h1><p>Say what you want. A vehicle brings it.</p></header>
        <div className="chat">
          <p className="msg app">Hi! What would you like, and where should it go?</p>
          {s.messages.map((m) => <p key={m.id} className={"msg " + m.role}>{m.text}</p>)}
          {s.thinking && <p className="msg app dots" aria-label="Thinking"><i /><i /><i /></p>}
          {!s.messages.length && <div className="hints">{HINTS.map((h) => <button key={h} onClick={() => send(h)}>{h}</button>)}</div>}
          <div ref={end} />
        </div>
        {live ? (
          <div className="ticket"><div><span>Pickup code</span><strong>{o!.code}</strong></div><p>{cartText(o!.lines)}<br />{doorText(o!.doors)}<br />{money(o!.total)}, sample price</p></div>
        ) : cart.length > 0 && (
          <div className="ticket cart">
            <ul>{cart.map((l) => <li key={l.key}><span>{lineName(l)}</span><b>{money(linePrice(l))}</b><span className="step"><button aria-label={`One fewer ${lineName(l)}`} onClick={() => s.edit(l.key, l.qty - 1)}>−</button>{l.qty}<button aria-label={`One more ${lineName(l)}`} onClick={() => s.edit(l.key, l.qty + 1)}>+</button></span></li>)}</ul>
            <button className="big" onClick={() => tell(s.checkout())}>{spot ? `Place order, ${money(total(cart))}` : "Choose where it goes"}</button>
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label htmlFor="order" className="sr">Your order</label>
          <input id="order" value={voice.on ? voice.heard : text} readOnly={voice.on} placeholder={voice.on ? "Listening…" : "Type your order"} autoComplete="off" maxLength={400} onChange={(e) => setText(e.target.value)} />
          {voice.supported && <button type="button" className={"mic" + (voice.on ? " on" : "")} aria-label={voice.on ? "Stop listening" : "Speak your order"} onClick={() => (voice.on ? voice.stop() : voice.start())}><svg viewBox="0 0 24 24" width="22"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>}
          <button className="send" aria-label="Send"><svg viewBox="0 0 24 24" width="22"><path d="M4 12h15M13 6l6 6-6 6" /></svg></button>
        </form>
        {voice.error && <p className="note" role="alert">{voice.error}</p>}
      </section>
      <section className="where" aria-label="Delivery">
        <div className="sky">
          <StreetMap path={live ? o!.path : undefined} to={live ? o!.spot : spot} f={live ? progress(o!, now) : 0} phase={ph} pick={live ? undefined : pick} />
          <div className="status" role="status"><b>{note || headline}</b>{live && <span>{(o!.meters / 1609.34).toFixed(1)} mi, about {minutes(o!)} min in real life. Shown {SPEEDUP} times faster.</span>}</div>
          <p className="credit">Simulated vehicle at {Math.round(METERS_PER_SECOND * 2.237)} mph. Sample kitchen and menu. Streets © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p>
        </div>
        {o && ph && <Vehicle phase={ph} doors={o.doors} place={o.spot.label} unlock={s.unlock} shut={s.shut} />}
        {o && live && s.shareable && <a className="other" href={"?vehicle=" + o.id} target="_blank" rel="noreferrer">Open the vehicle's screen on another device</a>}
        {!o && <div className="menu" aria-label="Menu">{MENU.map((m) => <button key={m.id} onClick={() => send("add " + m.name)}><span>{m.name}</span><b>{typeof m.price === "number" ? money(m.price) : "from " + money(m.price.small)}</b></button>)}</div>}
      </section>
    </main>
  );
}
