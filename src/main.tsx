import { ConvexProvider, ConvexReactClient } from "convex/react";
import { createRoot } from "react-dom/client";
import App, { Credit, progress, useNow } from "./App";
import { phase } from "../shared/order";
import { useStore, useVehicle } from "./convexStore";
import { StreetMap } from "./Map";
import { Keypad, Truck } from "./Vehicle";
import "./fonts";
import "./style.css";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const id = new URLSearchParams(location.search).get("vehicle");

function Customer() { return <App store={useStore()} />; }
function Screen({ id }: { id: string }) {
  const v = useVehicle(id), o = v.order, now = useNow(v.skew, !!o && !o.shutAt);
  if (!o) return <main className="alone"><p>{v.loading ? "Loading…" : "There's no vehicle at this link."}</p></main>;
  const ph = phase(o, now);
  return (
    <main className="alone">
      <section className="view" aria-label="Map"><StreetMap path={o.path} to={o.spot} f={progress(o, now)} phase={ph} /><Credit /></section>
      <section className={"trip " + ph} aria-label="The vehicle"><Truck phase={ph} doors={o.doors} /><Keypad phase={ph} doors={o.doors} place={o.spot.label} locked={Math.ceil((o.lockedUntil - now) / 1000)} unlock={v.unlock} shut={v.shut} /></section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(url ? <ConvexProvider client={new ConvexReactClient(url)}>{id ? <Screen id={id} /> : <Customer />}</ConvexProvider> : <p>Set VITE_CONVEX_URL, then build again.</p>);
