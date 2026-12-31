# Curb

Say "a large pepperoni pizza to Union Square", get a four-digit pickup code, and watch a delivery vehicle drive there on a live map. Enter the code on the vehicle's screen and your own doors open.

The vehicle, kitchen, menu and prices are samples. The streets are real, and so is the route: it follows one-way streets.

## How it uses each tool

- **Convex** holds orders, chat, routes and pickup codes. Every screen updates live. The code is checked on the server, never sent to the vehicle's screen, and five wrong tries lock the keypad for a minute.
- **Mastra** runs the agent that takes the order (`convex/agent.ts`). It can change an order only through checked tools, so it can't invent food or prices. With no model key, or if the model fails, built-in rules take over.
- **AssemblyAI** turns speech into text as you talk. The browser gets a one-minute token, never the key. Without a key, the browser's own speech recognition is used.

## Run it

    npm install
    npm run dev

Optional settings, added with `npx convex env set NAME value`:

| Name | What it does |
|---|---|
| `ORDER_MODEL` | Turns on the Mastra agent, for example `anthropic/claude-haiku-5-5` |
| `ANTHROPIC_API_KEY` | The key for that model |
| `ORDER_MODEL_URL`, `ORDER_MODEL_KEY` | Use any OpenAI-compatible model instead |
| `ASSEMBLYAI_API_KEY` | Turns on AssemblyAI speech |
| `BOT_SECRET` | Lets a chat bot order through `POST /say` (see `convex/http.ts`) |

`npm test` checks ordering, routes and codes. `npm run build && npx vite preview`, then `npm run e2e`, orders and picks up a pizza in a real browser. `npm run demo` builds a preview that needs no server.

## Put it online

1. `npx convex deploy` puts the backend on Convex and prints its URL.
2. `VITE_CONVEX_URL=<that URL> npm run build` makes the site in `dist/`, which any static host can serve. The live copy is on the `gh-pages` branch.

## Known limits

It covers downtown San Francisco only, one order per customer at a time, and takes no payments. Turn restrictions and traffic aren't modelled.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. `scripts/build_map.py` and `scripts/build_buildings.py` made `shared/map.json` and `shared/buildings.json` from an [OpenStreetMap extract](https://github.com/interline-io/planetutils/blob/master/examples/san-francisco-downtown.osm.pbf).
