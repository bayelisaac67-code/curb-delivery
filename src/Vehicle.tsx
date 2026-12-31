import { useEffect, useState } from "react";
import { doorKind, type Phase } from "../shared/order";

// The side that faces the customer: four pizza doors, two hot and two cold.
const DOORS = [
  ...[0, 1, 2, 3].map((i) => ({ id: "P" + (i + 1), x: 172, y: 52 + i * 29, w: 156, h: 25 })),
  { id: "H1", x: 336, y: 52, w: 84, h: 54 }, { id: "H2", x: 336, y: 110, w: 84, h: 54 },
  { id: "C1", x: 428, y: 52, w: 84, h: 54 }, { id: "C2", x: 428, y: 110, w: 84, h: 54 },
];
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const doorText = (doors: string[]) => `${doors.length === 1 ? "door" : "doors"} ${list(doors)}`;

function Inside({ d }: { d: (typeof DOORS)[number] }) {
  const x = d.x + d.w / 2, y = d.y + d.h;
  if (doorKind(d.id) === "Pizza") return <g><rect x={x - 48} y={y - 15} width="96" height="12" rx="2" fill="#e9c48c" /><path d={`M${x - 48} ${y - 10}h96`} stroke="#a8743a" strokeWidth="1.500" /></g>;
  if (doorKind(d.id) === "Hot") return <g><path d={`M${x - 20} ${y - 36}h40l-4 32h-32z`} fill="#e9c48c" /><path d={`M${x - 20} ${y - 36}h40l-1 8h-38z`} fill="#cf9f5e" /></g>;
  return <g>{[-13, 13].map((o) => <g key={o}><path d={`M${x + o - 9} ${y - 32}h18l-2.500 28h-13z`} fill="#fff" /><path d={`M${x + o - 8} ${y - 24}h16l-1 11h-14z`} fill={o < 0 ? "#bd2b56" : "#6b3a24"} /></g>)}</g>;
}

export function Truck({ phase, doors }: { phase: Phase; doors: string[] }) {
  const open = phase === "open", ready = phase === "arrived";
  return (
    <svg viewBox="28 6 596 252" className="truck" role="img" aria-label={open ? `The vehicle with ${doorText(doors)} open` : `The vehicle. Your food is behind ${doorText(doors)}`}>
      <path d="M28 236h596v22H28z" className="kerb-top" /><path d="M28 244h596v14H28z" className="kerb-face" />
      <ellipse cx="326" cy="236" rx="270" ry="6" className="shadow" />
      <rect x="236" y="14" width="150" height="14" rx="5" className="dark" /><rect x="293" y="6" width="36" height="12" rx="5" className="dark" />
      <path d="M66 200V96q0-30 21-51 21-20 52-20h413q34 0 34 34v141q0 8-8 8H74q-8 0-8-8z" className="body" />
      <path d="M66 184h520v16q0 8-8 8H74q-8 0-8-8z" className="skirt" />
      <path d="M66 124V96q0-30 21-51 21-20 52-20h15v88q0 11-11 11z" className="glass" /><path d="M80 98q0-24 17-40 14-13 32-14" className="shine" />
      <rect x="66" y="138" width="26" height="13" rx="6" className="lamp" /><rect x="574" y="128" width="12" height="34" rx="4" className="tail" />
      {DOORS.map((d) => {
        const mine = doors.includes(d.id), up = open && mine;
        return (
          <g key={d.id} className={"door" + (mine ? " mine" : "") + (up ? " up" : "")}>
            <rect x={d.x} y={d.y} width={d.w} height={d.h} rx="6" className="hole" />{up && <Inside d={d} />}
            <g className="flap"><rect x={d.x} y={d.y} width={d.w} height={d.h} rx="6" className="panel" /><text x={d.x + 11} y={d.y + 18}>{d.id}</text><rect x={d.x + d.w / 2 - 13} y={d.y + d.h - 8} width="26" height="3.500" rx="1.750" className="grip" /></g>
          </g>
        );
      })}
      <rect x="524" y="66" width="44" height="58" rx="7" className="dark" /><text x="546" y="100" textAnchor="middle" className="glow">{open ? "OPEN" : ready ? "PIN" : ""}</text>
      {[124, 532].map((x) => <g key={x}><path d={`M${x - 46} 208a46 46 0 0 1 92 0z`} className="arch" /><circle cx={x} cy="206" r="32" className="tyre" /><circle cx={x} cy="206" r="17" className="hub" /><circle cx={x} cy="206" r="5" className="tyre" /></g>)}
    </svg>
  );
}

const Back = () => <svg viewBox="0 0 24 24" width="24" className="icon" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12 9.500l5 5m0-5l-5 5" /></svg>;

type Props = { phase: Phase; doors: string[]; place: string; unlock(code: string): Promise<{ ok: boolean; say: string }>; shut(): void };
export function Keypad(p: Props) {
  const [code, setCode] = useState(""), [msg, setMsg] = useState(""), [bad, setBad] = useState(false), open = p.phase === "open", ready = p.phase === "arrived";
  useEffect(() => { setMsg(""); setCode(""); setBad(false); }, [p.phase]);
  const press = async (k: string) => {
    if (!ready) return;
    if (k === "del") return setCode((c) => c.slice(0, -1));
    const next = (code + k).slice(0, 4); setCode(next); setMsg(""); setBad(false);
    if (next.length === 4) { const r = await p.unlock(next); setMsg(r.ok ? "" : r.say); setBad(!r.ok); setCode(""); }
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select")) return; if (/^\d$/.test(e.key)) void press(e.key); else if (e.key === "Backspace") void press("del"); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });
  const text = msg || { cooking: "Packing at the kitchen", driving: `Driving to ${p.place}`, arrived: "Enter your pickup code", open: `Take your food from ${doorText(p.doors)}.`, done: "Picked up. Heading back.", cancelled: "Order cancelled" }[p.phase];
  return (
    <div className="pad">
      <p className={"say" + (bad ? " bad" : "")} role="status">{text}</p>
      {open ? <button className="big" onClick={p.shut}>Shut the doors</button> : ready && (
        <><div className={"digits" + (bad ? " bad" : "")} aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={code.length === i ? "next" : ""}>{code[i] ?? ""}</i>)}</div>
          <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) => k ? <button key={i} aria-label={k === "del" ? "Delete" : k} onClick={() => press(k)}>{k === "del" ? <Back /> : k}</button> : <span key={i} />)}</div></>
      )}
    </div>
  );
}
