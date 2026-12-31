import { useEffect, useState } from "react";
import { doorKind, type Phase } from "../shared/order";

// The side that faces the customer: four pizza doors, two hot and two cold.
const DOORS = [
  ...[0, 1, 2, 3].map((i) => ({ id: "P" + (i + 1), x: 176, y: 46 + i * 31, w: 150, h: 27 })),
  { id: "H1", x: 334, y: 46, w: 84, h: 58 }, { id: "H2", x: 334, y: 108, w: 84, h: 58 },
  { id: "C1", x: 426, y: 46, w: 84, h: 58 }, { id: "C2", x: 426, y: 108, w: 84, h: 58 },
];

export function Vehicle(p: { phase: Phase; doors: string[]; place: string; unlock(code: string): Promise<{ ok: boolean; say: string }>; shut(): void }) {
  const [code, setCode] = useState(""), [msg, setMsg] = useState(""), [bad, setBad] = useState(false), open = p.phase === "open", ready = p.phase === "arrived";
  useEffect(() => { setMsg(""); setCode(""); setBad(false); }, [p.phase]);
  const press = async (k: string) => {
    if (!ready) return;
    if (k === "del") return setCode((c) => c.slice(0, -1));
    const next = (code + k).slice(0, 4); setCode(next); setMsg(""); setBad(false);
    if (next.length === 4) { const r = await p.unlock(next); setMsg(r.say); setBad(!r.ok); setCode(""); }
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea")) return; if (/^\d$/.test(e.key)) void press(e.key); else if (e.key === "Backspace") void press("del"); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });
  const text = msg || { cooking: "Packing at the kitchen", driving: `Driving to ${p.place}`, arrived: "Enter your pickup code", open: `Open: ${p.doors.join(", ")}. Take your food.`, done: "Picked up. Heading back.", cancelled: "Order cancelled" }[p.phase];
  return (
    <section className={"vehicle" + (ready ? " ready" : "")} aria-label="The vehicle">
      <svg viewBox="0 0 640 236" className="truck" role="img" aria-label={open ? `Doors ${p.doors.join(", ")} are open` : "Vehicle with its doors shut"}>
        <ellipse cx="322" cy="222" rx="276" ry="9" className="shadow" />
        <path d="M76 186V74q0-44 44-44h432q36 0 36 36v120z" className="body" /><path d="M76 160h512v26H76z" className="skirt" />
        <path d="M76 104V74q0-44 44-44h30v74z" className="nose" /><circle cx="92" cy="138" r="9" className="lamp" /><rect x="578" y="118" width="10" height="34" rx="3" className="stop" />
        <rect x="528" y="58" width="42" height="56" rx="5" className="screen" /><text x="549" y="92" textAnchor="middle" className="glow">{open ? "OK" : ready ? "PIN" : "···"}</text>
        {DOORS.map((d) => {
          const mine = p.doors.includes(d.id), up = open && mine;
          return (
            <g key={d.id} className={"door" + (mine ? " mine" : "") + (up ? " up" : "")}>
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx="4" className="hole" />
              {up && (d.id[0] === "P" ? <g className="food"><rect x={d.x + 24} y={d.y + 11} width={d.w - 48} height="12" rx="2" /><path d={`M${d.x + 24} ${d.y + 15}h${d.w - 48}`} /></g> : <g className="food"><path d={`M${d.x + 24} ${d.y + 24}h36l-4 30h-28z`} /><path d={`M${d.x + 32} ${d.y + 24}q10-14 20 0`} fill="none" /></g>)}
              <g className="flap"><rect x={d.x} y={d.y} width={d.w} height={d.h} rx="4" className="panel" /><text x={d.x + 10} y={d.y + 19}>{d.id}</text><rect x={d.x + d.w / 2 - 12} y={d.y + d.h - 7} width="24" height="3" rx="1.5" className="grip" /></g>
            </g>
          );
        })}
        {[150, 498].map((x) => <g key={x}><path d={`M${x - 46} 194a46 46 0 0 1 92 0z`} className="fender" /><circle cx={x} cy="196" r="29" className="tyre" /><circle cx={x} cy="196" r="13" className="hub" /></g>)}
      </svg>
      <div className="pad">
        <p className={"say" + (bad ? " bad" : "")} role="status">{text}</p>
        {open ? <button className="big" onClick={p.shut}>Shut the doors</button> : (
          <><div className="digits" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}>{code[i] ?? ""}</i>)}</div>
            <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) => k ? <button key={i} disabled={!ready} aria-label={k === "del" ? "Delete" : k} onClick={() => press(k)}>{k === "del" ? "←" : k}</button> : <span key={i} />)}</div></>
        )}
      </div>
    </section>
  );
}
export const doorText = (doors: string[]) => ["Pizza", "Hot", "Cold"].map((k) => [k, doors.filter((d) => doorKind(d) === k)] as const).filter(([, d]) => d.length).map(([k, d]) => `${k}: ${d.join(", ")}`).join("  ·  ");
