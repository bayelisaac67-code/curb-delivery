// Checks that a stranger can clone this repository and get a working app.
// Starts an empty Daytona sandbox, clones the public code, installs it, runs the
// tests, then orders and picks up a pizza in a real browser there.
//   DAYTONA_API_KEY=... node scripts/clean_machine.mjs [branch]
const key = process.env.DAYTONA_API_KEY, branch = process.argv[2] ?? "main";
if (!key) { console.error("Set DAYTONA_API_KEY first."); process.exit(1); }
if (!/^[\w./-]+$/.test(branch)) { console.error("That isn't a branch name."); process.exit(1); }
const api = process.env.DAYTONA_API_URL ?? "https://app.daytona.io/api";
async function call(url, method = "GET", body) {
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) }), text = await r.text();
  if (!r.ok) throw new Error(`${method} ${new URL(url).pathname}: ${r.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const steps = [
  ["Clone the public code", `git clone --quiet --depth 1 --branch ${branch} https://github.com/bayelisaac67-code/curb-delivery.git curb`, 120],
  ["Install it", "cd curb && npm ci --no-audit --no-fund", 300],
  ["Type check and tests", "cd curb && npm test", 180],
  ["Build the app", "cd curb && npx vite build && npm run demo", 180],
  ["Get a browser", "cd curb && npx playwright-core install --with-deps chromium", 400],
  ["Order and pick up a pizza", `cd curb && (npx vite preview --outDir dist-demo --port 4173 >/tmp/site.log 2>&1 &) && sleep 4 && CHROME=$(find ~/.cache/ms-playwright -type f \\( -name chrome -o -name chrome-headless-shell \\) | head -1) npm run e2e -- http://127.0.0.1:4173`, 240],
];

// It deletes itself after 30 minutes even if this script is stopped half way.
let box = await call(`${api}/sandbox`, "POST", { cpu: 2, memory: 4, disk: 8, autoStopInterval: 30, autoDeleteInterval: 0, labels: { app: "curb" } });
console.log("Sandbox", box.id);
try {
  for (let i = 0; box.state !== "started"; i++) {
    if (i > 90 || /error|failed|destroy/.test(box.state)) throw new Error("The sandbox didn't start: " + box.state);
    await new Promise((r) => setTimeout(r, 2000));
    box = await call(`${api}/sandbox/${box.id}`);
  }
  for (const [name, command, timeout] of steps) {
    const t = Date.now(), r = await call(`${box.toolboxProxyUrl.replace(/\/$/, "")}/${box.id}/process/execute`, "POST", { command: `bash -lc ${JSON.stringify(command).replace(/\$/g, "\\$")}`, timeout });
    console.log(r.exitCode ? "FAIL" : "ok  ", name, `(${Math.round((Date.now() - t) / 1000)}s)`);
    if (r.exitCode) { console.log(r.result.slice(-3000)); process.exitCode = 1; break; }
  }
} finally { await call(`${api}/sandbox/${box.id}`, "DELETE").catch((e) => console.error("Delete the sandbox by hand:", e.message)); }
