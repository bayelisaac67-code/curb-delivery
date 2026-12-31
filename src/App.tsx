import { useEffect, useMemo, useRef, useState } from "react";
import { encode } from "uqr";
import { type Line, count, lineName, linePrice, total } from "../shared/cart";
import { type Item, MENU, SIZES, money } from "../shared/menu";
import { SPEEDUP, type Order, arrivedText, minutes, phase, placedText } from "../shared/order";
import { type LngLat, SPOTS } from "../shared/streets";
import { Food, PhotoCredits } from "./Food";
import { StreetMap } from "./Map";
import type { Msg, Store } from "./store";
import { Keypad, OnTheStreet, Truck, doorText } from "./Vehicle";
import { speak, useVoice } from "./voice";

export function useNow(skew: number, busy: boolean) {
  const [now, set] = useState(() => Date.now() + skew);
  useEffect(() => { set(Date.now() + skew); if (!busy) return; const t = setInterval(() => set(Date.now() + skew), 60); return () => clearInterval(t); }, [skew, busy]);
  return now;
}
export const progress = (o: Pick<Order, "departAt" | "arriveAt">, now: number) => Math.min(1, Math.max(0, (now - o.departAt) / (o.arriveAt - o.departAt)));

const HINTS = ["A large pepperoni pizza and two colas", "Jollof rice and a sobolo to SFMOMA"];
const GROUPS = [["pizza", "Pizza"], ["hot", "Hot food"], ["cold", "Cold drinks"]] as const;
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="24" className="icon" aria-hidden="true"><path d={d} /></svg>;
const MIC = "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3", SEND = "M12 19V5M6 11l6-6 6 6", PLUS = "M12 6v12M6 12h12", MINUS = "M6 12h12";

export const Credit = () => <p className="credit">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap<span> contributors</span></a></p>;

function Dish({ m, qty, add }: { m: Item; qty: number; add: (t: string) => void }) {
  const price = m.price, one = m.name.replace(/^(?!BBQ)./, (c) => c.toLowerCase());
  return (
    <li className={"dish " + m.kind}>
      <Food id={m.id} />
      <h3>{m.name}{qty > 0 && <span className="qty">{qty} in your order</span>}</h3>
      {typeof price === "number"
        ? <button className="add" onClick={() => add(`Add ${one}`)} aria-label={`Add ${one}, ${money(price)}`}>{money(price)}<Icon d={PLUS} /></button>
        : <div className="sizes" role="group" aria-label={`Add ${one}`}>{SIZES.map((s) => <button key={s} onClick={() => add(`Add a ${s} ${one}`)} aria-label={`Add a ${s} ${one}, ${money(price[s])}`}><span>{s}</span>${price[s] / 100}</button>)}</div>}
    </li>
  );
}

/** A code to scan, so the doors can be opened from a second device. */
function Scan({ url }: { url: string }) {
  const { data, size } = useMemo(() => encode(url, { border: 2 }), [url]);
  return <svg viewBox={`0 0 ${size} ${size}`} width="116" role="img" aria-label="QR code for the vehicle's screen"><path d={data.map((r, y) => r.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("")} /></svg>;
}

function Cart({ lines, edit }: { lines: Line[]; edit: Store["edit"] }) {
  return (
    <section className="cart" aria-label="Your order">
      <h2>Your order</h2>
      <ul>{lines.map((l) => (
        <li key={l.key}><Food id={l.id} /><span className="name">{lineName({ ...l, qty: 1 })}</span>
          <span className="step"><button aria-label={`One fewer ${lineName(l)}`} onClick={() => edit(l.key, l.qty - 1)}><Icon d={MINUS} /></button><b>{l.qty}</b><button aria-label={`One more ${lineName(l)}`} onClick={() => edit(l.key, l.qty + 1)}><Icon d={PLUS} /></button></span>
          <b className="price">{money(linePrice(l))}</b></li>
      ))}</ul>
    </section>
  );
}

const Progress = ({ f, to }: { f: number; to: string }) => <div className="progress"><div><i style={{ transform: `scaleX(${f})` }} /></div><p><span>Kitchen</span><span>{to}</span></p></div>;

/** The latest answer, with the rest of the chat one press away. Stays quiet when the screen already says the same thing. */
function Replies({ messages, thinking, quiet, start }: { messages: Msg[]; thinking: boolean; quiet: boolean; start: React.ReactNode }) {
  const [all, setAll] = useState(false), end = useRef<HTMLDivElement>(null), last = messages[messages.length - 1];
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [last?.id, thinking, all]);
  if (!messages.length && !thinking) return <>{start}</>;
  if (quiet && !all) return <>{start}</>;
  const asked = messages[messages.length - 2]?.role === "you" ? messages[messages.length - 2] : undefined, shown = all ? messages : messages.slice(-1);
  return (
    <div className={"replies" + (all ? " all" : "")}>
      {(messages.length > 2 || (asked && !all)) && <div className="asked"><span>{all ? "" : asked?.text}</span>{messages.length > 2 && <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : "Show the whole chat"}</button>}</div>}
      <div ref={end} className="lines" aria-live="polite">
        {shown.map((m) => <p key={m.id} className={m.role}>{m.text}</p>)}
        {thinking && <p className="app dots" aria-label="Thinking"><i /><i /><i /></p>}
      </div>
    </div>
  );
}

export default function App({ store: s }: { store: Store }) {
  const o = s.order && !s.order.cancelledAt ? s.order : null;
  const now = useNow(s.skew, !!o && !o.shutAt), ph = o ? phase(o, now) : undefined, live = !!o && ph !== "done", here = ph === "arrived" || ph === "open";
  const [text, setText] = useState(""), [note, setNote] = useState(""), aloud = useRef(false), where = useRef<HTMLSelectElement>(null), body = useRef<HTMLDivElement>(null);
  const voice = useVoice(s.assembly, s.voiceToken, (t) => { aloud.current = true; tell(s.say(t)); });
  const tell = (p: Promise<unknown>) => { setNote(""); p.catch(() => setNote("That didn't go through. Try again.")); };
  const last = s.messages[s.messages.length - 1];
  useEffect(() => { if (last?.role === "app" && aloud.current) speak(last.text); }, [last?.id]);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); if (live && innerWidth <= 860) scrollTo({ top: 0, behavior: "smooth" }); }, [o?.id, here, live]);
  const send = (t: string) => { if (!t.trim()) return; aloud.current = false; tell(s.say(t)); setText(""); };
  const pick = async (at: LngLat) => setNote((await s.pin(at)) ? "" : "That's outside the delivery area. Tap closer to a street.");
  const askWhere = () => { where.current?.focus(); try { where.current?.showPicker(); } catch { /* focus is enough */ } };
  const { cart, spot } = s.state, corner = spot && !SPOTS.some((p) => p.id === spot.id), items = cart.reduce((n, l) => n + l.qty, 0);
  const left = o && ph === "driving" ? Math.max(1, Math.round(((o.arriveAt - now) * SPEEDUP) / 60000)) : 0;
  const headline = live ? { cooking: "Packing your order", driving: `${left} min to ${o!.spot.label}`, arrived: `It's here, at ${o!.spot.label}`, open: "Your doors are open", done: "", cancelled: "" }[ph!] : "";

  return (
    <main className={live ? "live" : "ordering"}>
      <header>
        <h1>Curb</h1>
        {live ? <p className="to">{(o!.meters / 1609.34).toFixed(1)} miles, shown {SPEEDUP} times faster</p> : (
          <label className="to"><span>Deliver to</span>
            <select ref={where} value={spot?.id ?? ""} onChange={(e) => send(`Deliver to ${SPOTS.find((p) => p.id === e.target.value)!.label}`)}>
              {!spot && <option value="" disabled>Choose a place</option>}{corner && <option value={spot.id} disabled>{spot.label}</option>}
              {SPOTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select><Icon d="M7 10l5 5 5-5" />
          </label>
        )}
      </header>

      <section className="view" aria-label="Map">
        <StreetMap path={live ? o!.path : undefined} to={live ? o!.spot : spot} f={live ? progress(o!, now) : 0} phase={ph} card={live && s.shareable && ph !== "open" && <a className="scan" href={"?vehicle=" + o!.id} target="_blank" rel="noreferrer"><Scan url={`${location.origin}${location.pathname}?vehicle=${o!.id}`} /><span><b>Use your phone as the vehicle's screen</b>Scan this, then type your code there when it arrives.</span></a>} pick={live ? undefined : pick} choose={(l) => send(`Deliver to ${l}`)} />
        {!live && <p className={"tip" + (note ? "" : spot ? " sr" : " hint")} role="status">{note || (spot ? `Delivering to ${spot.label}` : "Tap the map to set your stop")}</p>}
        <Credit />
      </section>

      <div className="body" ref={body}>
        {live ? (
          <section className={"trip " + ph} aria-label="Your delivery">
            <h2 role="status">{headline}</h2>
            {!here && <Progress f={ph === "driving" ? progress(o!, now) : 0} to={o!.spot.label} />}
            {ph !== "open" && <div className="ticket"><p>Pickup code</p><strong aria-label={o!.code}>{o!.code}</strong></div>}
            {here && <Truck phase={ph!} doors={o!.doors} />}
            {here ? <Keypad phase={ph!} doors={o!.doors} place={o!.spot.label} locked={Math.ceil((o!.lockedUntil - now) / 1000)} unlock={s.unlock} shut={s.shut} /> : (
              <><p className="behind">Your food is behind <b>{doorText(o!.doors)}</b>. Enter the code when the vehicle stops and they open.</p><Truck phase={ph!} doors={o!.doors} /></>
            )}
            {ph !== "arrived" && <ul className="receipt">{o!.lines.map((l) => <li key={l.key}><span>{l.qty} {lineName(l)}</span><b>{money(linePrice(l))}</b></li>)}<li className="sum"><span>Total, about {minutes(o!)} min door to door</span><b>{money(o!.total)}</b></li></ul>}
            {s.shareable && <a className="other" href={"?vehicle=" + o!.id} target="_blank" rel="noreferrer">Open the vehicle's screen on another device</a>}
          </section>
        ) : (
          <>
            {ph === "done" && !cart.length && <p className="done">Picked up. Enjoy your food.</p>}
            {!cart.length && ph !== "done" && <section className="intro"><h2><span>Order out loud.</span> This drives it to you.</h2><OnTheStreet /></section>}
            {cart.length > 0 && <Cart lines={cart} edit={s.edit} />}
            {GROUPS.map(([kind, title]) => (
              <section key={kind} aria-label={title}><h2>{title}</h2>
                <ul className={"dishes " + kind}>{MENU.filter((m) => m.kind === kind).map((m) => <Dish key={m.id} m={m} qty={count(cart.filter((l) => l.id === m.id), kind)} add={send} />)}</ul>
              </section>
            ))}
            {s.telegram?.startsWith("https://t.me/") && <p className="chat"><a href={s.telegram} target="_blank" rel="noreferrer">Order from Telegram</a> and get a message when it arrives.</p>}
            <p className="fine">This is a demo. The kitchen, menu, prices and vehicle are samples, and nothing is charged.</p>
            <PhotoCredits />
          </>
        )}
      </div>

      <footer>
        {!live && cart.length > 0 && <button className="big checkout" onClick={() => (spot ? tell(s.checkout()) : askWhere())}><span>{spot ? "Place order" : "Choose where it goes"}</span><b>{items} {items === 1 ? "item" : "items"}, {money(total(cart))}</b></button>}
        <Replies messages={s.messages} thinking={s.thinking} quiet={!!last && (live ? [placedText(o!), arrivedText(o!)].includes(last.text) : ph === "done" && last.at < o!.shutAt!)} start={live ? null : <div className="hints">{HINTS.map((h) => <button key={h} onClick={() => send(h)}>{h}</button>)}</div>} />
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className={voice.on ? "hearing" : ""}>
          <label htmlFor="order" className="sr">Your order</label>
          <input id="order" value={voice.on ? voice.heard : text} readOnly={voice.on} placeholder={voice.on ? "Listening" : live ? "Ask where it is" : "Two large pizzas to City Hall"} autoComplete="off" maxLength={400} onChange={(e) => setText(e.target.value)} />
          {(text.trim() && !voice.on) || !voice.supported
            ? <button className="round" aria-label="Send"><Icon d={SEND} /></button>
            : <button type="button" className="round mic" aria-label={voice.on ? "Stop listening" : "Speak your order"} aria-pressed={voice.on} onClick={() => (voice.on ? voice.stop() : voice.start())}><Icon d={MIC} /></button>}
        </form>
        {(voice.error || (live && note)) && <p className="note" role="alert">{voice.error || note}</p>}
      </footer>
    </main>
  );
}
