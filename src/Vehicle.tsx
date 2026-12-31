import { useEffect, useState } from "react";
import type { Phase } from "../shared/order";
import openC1 from "./pictures/open-C1.webp";
import openC2 from "./pictures/open-C2.webp";
import openH1 from "./pictures/open-H1.webp";
import openH2 from "./pictures/open-H2.webp";
import openP1 from "./pictures/open-P1.webp";
import openP2 from "./pictures/open-P2.webp";
import openP3 from "./pictures/open-P3.webp";
import openP4 from "./pictures/open-P4.webp";
import side from "./pictures/side.webp";
import street from "./pictures/street.webp";

//META
const SIDE = { w: 1267, h: 789 };
// Each door: its open picture, where that goes over the side picture (left, top, width in %), and its corners.
const DOORS: Record<string, { open: string; at: number[]; face: number[][] }> = {
  C1: { open: openC1, at: [67.561, 31.432, 17.758], face: [[794.4, 308.3], [795.6, 199.0], [680.1, 200.2], [679.4, 310.2]] },
  C2: { open: openC2, at: [55.801, 31.559, 17.364], face: [[677.9, 310.2], [678.6, 200.2], [561.5, 201.4], [561.2, 312.2]] },
  H1: { open: openH1, at: [67.64, 13.181, 17.837], face: [[795.7, 195.9], [796.9, 85.7], [680.9, 86.1], [680.1, 197.1]] },
  H2: { open: openH2, at: [55.801, 13.308, 17.443], face: [[678.7, 197.1], [679.4, 86.1], [561.7, 86.5], [561.5, 198.3]] },
  P1: { open: openP1, at: [24.467, 13.435, 25.888], face: [[439.4, 141.8], [439.3, 86.9], [248.3, 87.5], [248.9, 143.0]] },
  P2: { open: openP2, at: [24.546, 22.687, 25.809], face: [[439.6, 199.5], [439.4, 144.9], [248.9, 146.1], [249.4, 201.4]] },
  P3: { open: openP3, at: [24.625, 31.939, 25.73], face: [[439.7, 257.0], [439.6, 202.6], [249.4, 204.5], [250.0, 259.5]] },
  P4: { open: openP4, at: [24.625, 41.191, 25.73], face: [[439.8, 314.2], [439.7, 260.1], [250.0, 262.7], [250.5, 317.4]] },
};
//END
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const doorText = (doors: string[]) => `${doors.length === 1 ? "door" : "doors"} ${list(doors)}`;

export const OnTheStreet = () => <img src={street} width="1350" height="900" className="street" alt="The delivery vehicle: a cream four-wheeled box, with a screen on its nose and ten doors along its side" />;

/** The kerb side of the vehicle, with your doors marked while it waits and open once the code is right. */
export function Truck({ phase, doors }: { phase: Phase; doors: string[] }) {
  const open = phase === "open", mine = Object.keys(DOORS).filter((d) => doors.includes(d));
  return (
    <div className="truck" role="img" aria-label={open ? `The vehicle with ${doorText(doors)} open` : `The vehicle. Your food is behind ${doorText(doors)}`}>
      <img src={side} width={SIDE.w} height={SIDE.h} alt="" />
      {mine.map((d) => <img key={d} src={DOORS[d].open} alt="" className={"opened" + (open ? " on" : "")} style={{ left: `${DOORS[d].at[0]}%`, top: `${DOORS[d].at[1]}%`, width: `${DOORS[d].at[2]}%` }} />)}
      <svg viewBox={`0 0 1000 ${(1000 * SIDE.h) / SIDE.w}`} className={open ? "open" : ""} aria-hidden="true">
        {mine.map((d) => { const f = DOORS[d].face, x = (f[0][0] + f[1][0] + f[2][0] + f[3][0]) / 4, y = (f[0][1] + f[1][1] + f[2][1] + f[3][1]) / 4; return <g key={d}><polygon points={f.map((p) => p.join()).join(" ")} /><g transform={open ? `translate(${Math.min(...f.map((p) => p[0])) + 34} ${Math.max(...f.map((p) => p[1])) - 22})` : `translate(${x + 8} ${y})`}><rect x="-31" y="-21" width="62" height="42" rx="6" /><text>{d}</text></g></g>; })}
      </svg>
    </div>
  );
}

const Back = () => <svg viewBox="0 0 24 24" width="24" className="icon" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12 9.500l5 5m0-5l-5 5" /></svg>;

type Props = { phase: Phase; doors: string[]; place: string; /** Seconds until a locked keypad works again. */ locked: number; unlock(code: string): Promise<{ ok: boolean; say: string }>; shut(): void };
export function Keypad(p: Props) {
  const [code, setCode] = useState(""), [msg, setMsg] = useState(""), [bad, setBad] = useState(false), open = p.phase === "open", ready = p.phase === "arrived", shutOut = ready && p.locked > 0;
  useEffect(() => { setMsg(""); setCode(""); setBad(false); }, [p.phase, p.locked > 0]);
  const press = async (k: string) => {
    if (!ready || shutOut) return;
    if (k === "del") return setCode((c) => c.slice(0, -1));
    const next = (code + k).slice(0, 4); setCode(next); setMsg(""); setBad(false);
    if (next.length === 4) { const r = await p.unlock(next); setMsg(r.ok ? "" : r.say); setBad(!r.ok); setCode(""); }
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select")) return; if (/^\d$/.test(e.key)) void press(e.key); else if (e.key === "Backspace") void press("del"); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });
  const text = (shutOut && `Too many wrong codes. Try again in ${p.locked} ${p.locked === 1 ? "second" : "seconds"}.`) || msg || { cooking: "Packing at the kitchen", driving: `Driving to ${p.place}`, arrived: "Enter your pickup code", open: `Take your food from ${doorText(p.doors)}.`, done: "Picked up. Heading back.", cancelled: "Order cancelled" }[p.phase];
  return (
    <div className={"pad" + (ready ? " screen" : "")}>
      {ready && <p className="where">The vehicle's keypad</p>}
      <p className={"say" + (bad ? " bad" : "")} role="status">{text}</p>
      {open ? <button className="big" onClick={p.shut}>Shut the doors</button> : ready && (
        <><div className={"digits" + (bad ? " bad" : "")} aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={code.length === i ? "next" : ""}>{code[i] ?? ""}</i>)}</div>
          <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) => k ? <button key={i} disabled={shutOut} aria-label={k === "del" ? "Delete" : k} onClick={() => press(k)}>{k === "del" ? <Back /> : k}</button> : <span key={i} />)}</div></>
      )}
    </div>
  );
}
