import { createRoot } from "react-dom/client";
import App from "./App";
import { useStore } from "./demoStore";
import "./fonts";
import "./style.css";
function Demo() { return <App store={useStore()} />; }
createRoot(document.getElementById("root")!).render(<Demo />);
