// The food, drawn from above like it sits on a counter. No photos, so nothing here pretends to be a real dish.
import { memo } from "react";

type P = [number, number];
/** Spreads n points evenly inside a circle, the way toppings land on a pizza. */
const spread = (n: number, r: number, turn = 0): P[] =>
  Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + turn, d = r * Math.sqrt((i + 0.6) / n); return [60 + d * Math.cos(a), 60 + d * Math.sin(a)]; });
const C = ({ at, r, f, o }: { at: P; r: number; f: string; o?: number }) => <circle cx={at[0]} cy={at[1]} r={r} fill={f} opacity={o} />;

function Pizza({ sauce, cheese, children }: { sauce: string; cheese: string; children: React.ReactNode }) {
  return (
    <>
      <ellipse cx="60" cy="66" rx="50" ry="49" fill="#14231b" opacity=".13" />
      <circle cx="60" cy="60" r="50" fill="#c9843a" /><circle cx="60" cy="59" r="48" fill="#e3a657" />
      {spread(26, 47, 1).filter((p) => Math.hypot(p[0] - 60, p[1] - 60) > 41).map((p, i) => <C key={i} at={p} r={2.4} f="#b56f2b" o={0.55} />)}
      <circle cx="60" cy="60" r="41.5" fill={sauce} /><circle cx="60" cy="60" r="39" fill={cheese} />
      {spread(11, 34, 0.7).map((p, i) => <C key={i} at={p} r={4.5 + (i % 3)} f="#fff" o={0.22} />)}
      {children}
      <path d="M60 10v100M16.7 35l86.6 50M16.7 85l86.6-50" stroke="#8a4a17" strokeWidth="1.1" opacity=".38" />
    </>
  );
}
const Pepperoni = () => <Pizza sauce="#b8321c" cheese="#f3b843">{spread(13, 33, 0.3).map((p, i) => <g key={i}><C at={[p[0] + 0.6, p[1] + 1.4]} r={6.6} f="#7c1d10" o={0.35} /><C at={p} r={6.4} f="#c9341f" /><C at={[p[0] - 1.2, p[1] - 1.4]} r={3.6} f="#de5236" /></g>)}</Pizza>;
const Margherita = () => (
  <Pizza sauce="#b8321c" cheese="#d5472a">
    {spread(8, 31, 0.9).map((p, i) => <g key={i}><ellipse cx={p[0]} cy={p[1]} rx={8.4} ry={6.6} transform={`rotate(${i * 47} ${p[0]} ${p[1]})`} fill="#fff3dc" /><C at={[p[0] - 1.6, p[1] - 1.2]} r={3} f="#fff" /></g>)}
    {spread(6, 27, 2.6).map((p, i) => <g key={i} transform={`translate(${p[0]} ${p[1]}) rotate(${i * 71})`}><path d="M-7 0Q0-6.5 8 0 0 6.5-7 0z" fill="#2f8a3d" /><path d="M-6 0H7" stroke="#1d6229" strokeWidth=".9" /></g>)}
  </Pizza>
);
const Veggie = () => (
  <Pizza sauce="#b8321c" cheese="#f3c55c">
    {spread(7, 30, 0.2).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="6" fill="none" stroke={i % 2 ? "#3f9a46" : "#d8402b"} strokeWidth="2.7" />)}
    {spread(9, 34, 1.7).map((p, i) => <g key={i}><C at={p} r={3.6} f="#2c2a36" /><C at={p} r={1.4} f="#f3c55c" /></g>)}
    {spread(5, 24, 3.4).map((p, i) => <g key={i} transform={`translate(${p[0]} ${p[1]}) rotate(${i * 63})`}><path d="M-6.5 1.5a6.5 6 0 0 1 13 0q0 2-3.5 1.6V7h-6V3.100q-3.500.4-3.500-1.600z" fill="#f6ead6" stroke="#b99a72" strokeWidth=".9" /></g>)}
  </Pizza>
);
const Bbq = () => (
  <Pizza sauce="#6f2a12" cheese="#efb24a">
    {spread(10, 32, 0.5).map((p, i) => <rect key={i} x={p[0] - 5.5} y={p[1] - 4} width="11" height="8" rx="3" transform={`rotate(${i * 53} ${p[0]} ${p[1]})`} fill="#f4dcae" stroke="#c98d43" strokeWidth="1.1" />)}
    {spread(6, 28, 2.1).map((p, i) => <path key={i} d={`M${p[0] - 6} ${p[1] + 2}q6-8 12 0`} fill="none" stroke="#8d3b74" strokeWidth="2" />)}
    <path d="M27 47q8-13 14 1t14-3 14 1 14-2 10 3M27 66q8-13 14 1t14-3 14 1 14-2 10 3M35 85q8-11 13 0t13-3 13 1 11-2" fill="none" stroke="#5b1f0c" strokeWidth="2.3" strokeLinecap="round" />
  </Pizza>
);
const Jollof = () => (
  <>
    <ellipse cx="60" cy="67" rx="49" ry="47" fill="#14231b" opacity=".13" /><circle cx="60" cy="60" r="49" fill="#23694a" /><circle cx="60" cy="59" r="46" fill="#2f8560" /><circle cx="60" cy="61" r="40" fill="#1b5139" />
    <circle cx="60" cy="61" r="38" fill="#d9541e" />
    {spread(120, 35).map((p, i) => <rect key={i} x={p[0] - 2.6} y={p[1] - 0.9} width="5.200" height="1.900" rx=".95" transform={`rotate(${i * 67} ${p[0]} ${p[1]})`} fill={["#f0823a", "#e56a26", "#f59b52"][i % 3]} />)}
    {[[43, 45, -30], [54, 38, -8], [66, 38, 14]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><ellipse rx="6.500" ry="9" fill="#a85f17" /><ellipse rx="5.200" ry="7.600" fill="#f2b632" /><path d="M0-3.500v7" stroke="#c98412" strokeWidth="1.400" strokeLinecap="round" /></g>)}
    {spread(7, 24, 4).map((p, i) => <rect key={i} x={p[0]} y={p[1] + 6} width="4.400" height="3" rx="1" transform={`rotate(${i * 40} ${p[0]} ${p[1]})`} fill="#3f9a46" />)}
  </>
);
const Wings = () => (
  <>
    <ellipse cx="60" cy="67" rx="50" ry="46" fill="#14231b" opacity=".13" /><circle cx="60" cy="60" r="49" fill="#fff" /><circle cx="60" cy="60" r="40" fill="none" stroke="#dfe6dc" strokeWidth="2" />
    {[[40, 46, -38], [70, 38, 24], [84, 62, 82], [61, 63, -6], [38, 74, -76], [66, 85, 148]].map(([x, y, r]) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-3 7h6l1 9q2 3-1 4-3 1.500-3-1-1 2.500-3.500 1-2.500-1.500-.5-4z" fill="#f7ead4" stroke="#d5bb92" strokeWidth=".8" /><path d="M-3.500 10Q-13 4-11-6-8-16 1-15q11 1 10.500 10Q11 5 3.500 10z" fill="#a9320f" /><path d="M-3 7.500Q-10.500 2-9-6-6.500-13.500 1-13q8.500 1 8 8Q8.500 3 3 7.500z" fill="#d9531b" /><path d="M-5-5q2-5 7-5" stroke="#ffb27a" strokeWidth="2.200" fill="none" strokeLinecap="round" /></g>
    ))}
    {spread(9, 32, 1).map((p, i) => <rect key={i} x={p[0]} y={p[1]} width="4" height="1.700" rx=".8" transform={`rotate(${i * 50} ${p[0]} ${p[1]})`} fill="#3f9a46" />)}
  </>
);
const Garlic = () => (
  <>
    <rect x="12" y="24" width="98" height="80" rx="12" fill="#14231b" opacity=".13" /><rect x="11" y="18" width="98" height="80" rx="12" fill="#a86a35" /><rect x="14" y="20" width="92" height="75" rx="10" fill="#c08247" /><path d="M20 38h80M18 58h84M20 78h80" stroke="#a86a35" strokeWidth="1.300" />
    {[[36, 41, -14], [62, 38, 5], [87, 44, 16], [35, 75, 9], [61, 75, -8], [86, 77, -18]].map(([x, y, r], k) => (
      <g key={k} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-11.500" y="-15.500" width="23" height="32" rx="11" fill="#99571c" /><rect x="-11.500" y="-16.500" width="23" height="32" rx="11" fill="#d08f3f" /><rect x="-8.500" y="-13.500" width="17" height="26" rx="8.500" fill="#f7dd94" /><ellipse cx="-1" cy="-3" rx="5" ry="7" fill="#fff0bd" />{[[-3, -7], [3, -2], [-2, 4], [3, 8]].map(([a, b]) => <rect key={b} x={a} y={b} width="3.400" height="1.700" rx=".8" transform={`rotate(${b * 23} ${a} ${b})`} fill="#4c8f35" />)}</g>
    ))}
  </>
);
const Glass = ({ drink, light, children }: { drink: string; light: string; children?: React.ReactNode }) => (
  <>
    <ellipse cx="62" cy="106" rx="30" ry="5" fill="#14231b" opacity=".16" /><path d="M32 20h56l-7 80q-.6 6-7 6H46q-6.400 0-7-6z" fill="#fff" opacity=".9" />
    <path d="M36 34h48l-5.700 63q-.4 5-5 5H46.700q-4.600 0-5-5z" fill={drink} /><path d="M36 34h48l-.7 8H36.700z" fill={light} />
    <g fill="#fff" opacity=".34"><rect x="42" y="39" width="15" height="15" rx="3" transform="rotate(-14 49 46)" /><rect x="61" y="44" width="15" height="15" rx="3" transform="rotate(17 68 51)" /><rect x="47" y="59" width="13" height="13" rx="3" transform="rotate(26 53 65)" /></g>
    <path d="M43 40l4.500 54" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" opacity=".4" />{children}
  </>
);
const Sobolo = () => <Glass drink="#8f1239" light="#bd2b56"><path d="M70 6L60 60" stroke="#0a7d3e" strokeWidth="4.500" strokeLinecap="round" /><circle cx="87" cy="25" r="13" fill="#e98a1c" /><circle cx="87" cy="25" r="10.500" fill="#ffc45c" /><path d="M87 15v20M78.300 20l17.400 10M78.300 30l17.400-10" stroke="#e98a1c" strokeWidth="1.500" /></Glass>;
const Cola = () => <Glass drink="#3a1a10" light="#6b3a24"><path d="M68 6L60 60" stroke="#d8402b" strokeWidth="4.500" strokeLinecap="round" /><g fill="#d9a679" opacity=".6"><circle cx="52" cy="80" r="1.800" /><circle cx="66" cy="74" r="1.500" /><circle cx="59" cy="90" r="1.700" /><circle cx="70" cy="86" r="1.300" /></g></Glass>;
const Water = () => (
  <>
    <ellipse cx="62" cy="111" rx="24" ry="4.500" fill="#14231b" opacity=".16" /><rect x="50" y="6" width="20" height="13" rx="3" fill="#1668a8" /><path d="M52 19h16v7q0 5 7 11 6 5 6 13v52q0 9-9 9H48q-9 0-9-9V50q0-8 6-13 7-6 7-11z" fill="#bfe3f5" />
    <path d="M39 58h42v44q0 9-9 9H48q-9 0-9-9z" fill="#8ccdec" /><rect x="39" y="62" width="42" height="24" fill="#fff" /><path d="M60 65q7 8 7 12.500a7 7 0 0 1-14 0Q53 73 60 65z" fill="#1668a8" /><path d="M45 48v52" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" opacity=".6" />
  </>
);

const ART: Record<string, () => React.ReactNode> = { pepperoni: Pepperoni, margherita: Margherita, veggie: Veggie, bbq: Bbq, jollof: Jollof, wings: Wings, garlic: Garlic, sobolo: Sobolo, cola: Cola, water: Water };
export const Food = memo(function Food({ id }: { id: string }) {
  const Art = ART[id];
  return <svg viewBox="0 0 120 120" className="food-art" aria-hidden="true">{Art && <Art />}</svg>;
});
