import photon from "@photon-ai/convex/convex.config";
import { defineApp } from "convex/server";

const app = defineApp();
app.use(photon); // Orders from Telegram, iMessage and other chat apps
export default app;
