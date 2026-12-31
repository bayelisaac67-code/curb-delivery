# Hackathon log

- **Project:** Curb
- **Event:** Build Break
- **What it does:** Say or type a food order, get a four-digit pickup code, and watch a simulated delivery vehicle drive to you on a live map of downtown San Francisco.
- **Live app:** https://bayelisaac67-code.github.io/curb-delivery/
- **Repo:** https://github.com/bayelisaac67-code/curb-delivery
- **Frontend:** Other
- **Convex deployment:** https://dynamic-armadillo-213.convex.cloud
- **Components:** none
- **Partner stack:** convex, mastra, assemblyai
- **Convex features:** schema, tables, indexes, queries, mutations, actions, HTTP actions, scheduled functions, realtime queries
- **Auth:** none
- **AI models:** none on by default; the model is set with ORDER_MODEL
- **Started:** 2026-12-31T06:03:36Z
- **Last updated:** 2026-12-31T16:48:06Z

## Partner evidence

- **Convex:** schema, tables, indexes, queries, mutations, actions, HTTP actions, scheduled functions, realtime queries (`convex/schema.ts`, `convex/orders.ts`, `convex/http.ts`)
- **Mastra:** agent that takes the order through checked tools; off until a model key is set, when built-in rules answer instead (`convex/agent.ts`)
- **AssemblyAI:** live speech to text with short-lived tokens; off until a key is set, when the browser's own speech recognition is used (`convex/voice.ts`, `src/voice.ts`)

## Log

### 2026-12-31 - 1bcf042
Built the order flow end to end: type or say an order, check out, get a pickup
code, watch the vehicle follow real streets, then enter the code to open your
doors. Five wrong codes lock the keypad for a minute. Buttons, built-in rules
and the Mastra agent all change an order through the same checks
(`convex/orders.ts`, `convex/agent.ts`, `shared/cart.ts`, `shared/streets.ts`).

### 2026-12-31 - 9188a8b
Made phones show the map first when a trip starts, switched the build to
relative paths so any static host can serve it, and put the app online with its
backend on Convex (`src/App.tsx`, `vite.config.ts`, `convex.json`).

### 2026-12-31 - dc7eebc
Redesigned every screen. The menu now has a drawing of each dish and a price for
each pizza size, the map shows downtown's real buildings, and the trip screen
leads with the time left, the pickup code and the doors to open. The keypad
appears only once the vehicle has stopped (`src/App.tsx`, `src/Food.tsx`,
`src/Map.tsx`, `src/Vehicle.tsx`, `scripts/build_buildings.py`).

### 2026-12-31 - second redesign
Replaced every drawing. The menu uses real food photos, credited in the app and
in `README.md`, and the vehicle is now rendered from the project's own 3D
design: driving, stopped with your doors marked, and with those doors open
(`src/pictures`, `src/Food.tsx`, `src/Vehicle.tsx`). The screens are plain white
with one accent colour, and the map always fills its frame (`src/style.css`,
`src/Map.tsx`).
