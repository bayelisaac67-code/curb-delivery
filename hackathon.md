# Hackathon log

- **Project:** Curb
- **Event:** Build Break
- **What it does:** Say or type a food order, get a four-digit pickup code, and watch a simulated delivery vehicle drive to you on a live map of downtown San Francisco.
- **Live app:** https://bayelisaac67-code.github.io/curb-delivery/
- **Repo:** https://github.com/bayelisaac67-code/curb-delivery
- **Frontend:** Other
- **Convex deployment:** https://dynamic-armadillo-213.convex.cloud
- **Components:** @photon-ai/convex
- **Partner stack:** convex, mastra, assemblyai, photon, daytona, revyl
- **Convex features:** schema, tables, indexes, queries, mutations, actions, HTTP actions, scheduled functions, realtime queries
- **Auth:** none
- **AI models:** none on by default; the model is set with ORDER_MODEL
- **Started:** 2026-12-31T06:03:36Z
- **Last updated:** 2026-12-31T18:29:24Z

## Partner evidence

- **Convex:** schema, tables, indexes, queries, mutations, actions, HTTP actions, scheduled functions, realtime queries (`convex/schema.ts`, `convex/orders.ts`, `convex/http.ts`)
- **Mastra:** agent that takes the order through checked tools; off until a model key is set, when built-in rules answer instead (`convex/agent.ts`)
- **AssemblyAI:** live speech to text with short-lived tokens; off until a key is set, when the browser's own speech recognition is used (`convex/voice.ts`, `src/voice.ts`)
- **Photon:** orders from Telegram, iMessage and other chat apps through its Convex component, with a message on arrival; off until its keys are set (`convex/convex.config.ts`, `convex/chat.ts`)
- **Daytona:** a clean-machine check that clones this repository into a sandbox, tests it and places an order; run by hand (`scripts/clean_machine.mjs`)
- **Revyl:** an order placed on the live site from a cloud browser; run by hand (`verify.config.ts`, `verify/order.mts`)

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

### 2026-12-31 - partner tools
Added ordering from chat apps with Photon. A chat is an ordinary session, so
replies, the pickup code and the arrival notice go back to it (`convex/chat.ts`,
`tests/chat.test.ts`). Added a clean-machine check on
Daytona and a phone-size order on Revyl. None of the three has run on its service yet
(`scripts/clean_machine.mjs`, `verify/order.mts`).

### 2026-12-31 - tried as a stranger would
Ordering now handles plurals, misspellings, mixed sizes ("two pepperoni pizzas,
one large and one small"), swaps and "cancel", and says so when a food or place
isn't offered instead of dropping it (`shared/understand.ts`,
`tests/shared.test.ts`). Speech keeps what is said while the connection opens and
gives a clear message when the microphone fails (`src/voice.ts`). The keypad fits
laptop screens and counts down while locked, and a code on the map opens the
vehicle's own screen on a phone (`src/App.tsx`, `src/Vehicle.tsx`, `src/Map.tsx`).
