# Curb

Say "a large pepperoni pizza to Union Square", get a four-digit pickup code, and watch a delivery vehicle drive there on a live map. Enter the code on the vehicle's screen and your own doors open.

The vehicle, kitchen, menu and prices are samples. The streets are real, and so is the route: it follows one-way streets.

## How it uses each tool

- **Convex** holds orders, chat, routes and pickup codes. Every screen updates live. The code is checked on the server, never sent to the vehicle's screen, and five wrong tries lock the keypad for a minute.
- **Mastra** runs the agent that takes the order (`convex/agent.ts`). It can change an order only through checked tools, so it can't invent food or prices. With no model key, or if the model fails, built-in rules take over.
- **Photon** takes orders from Telegram, iMessage and other chat apps (`convex/chat.ts`). A chat uses the same rules, limits and pickup code as the site, and gets a message when the vehicle arrives. Off until its settings are added.
- **AssemblyAI** turns speech into text as you talk. The browser gets a one-minute token, never the key. Without a key, the browser's own speech recognition is used.

Two more tools test the app rather than run in it:

- **Daytona** starts an empty cloud computer, clones this repository, runs the tests, then orders and picks up a pizza in a browser there: `DAYTONA_API_KEY=... npm run check:clean` (`scripts/clean_machine.mjs`).
- **Revyl** orders from the live site in a cloud browser at a phone's size, checks what the screen says and keeps a recording: `npx @revyl/verify login`, then `npm run check:phone` (`verify/order.mts`).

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
| `PHOTON_PROJECT_ID`, `PHOTON_API_KEY`, `PHOTON_WEBHOOK_SECRET` | Turn on ordering from chat apps. In Photon, send the `message.received` event to `https://<your deployment>.convex.site/photon/webhook` |
| `TELEGRAM_LINK` | Shows the Telegram bot on the site, for example `https://t.me/YourBot` |
| `SITE_URL` | Adds a link to the vehicle's screen to orders from a chat |
| `BOT_SECRET` | Lets a chat bot order through `POST /say` (see `convex/http.ts`) |

`npm test` checks ordering, routes, codes and chat orders. `npm run build && npx vite preview`, then `npm run e2e`, orders and picks up a pizza in a real browser. `npm run demo` builds a preview that needs no server.

## Put it online

1. `npx convex deploy` puts the backend on Convex and prints its URL.
2. `VITE_CONVEX_URL=<that URL> npm run build` makes the site in `dist/`, which any static host can serve. The live copy is on the `gh-pages` branch.

## Known limits

It covers downtown San Francisco only, one order per customer at a time, and takes no payments. Turn restrictions and traffic aren't modelled.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. `scripts/build_map.py` and `scripts/build_buildings.py` made `shared/map.json` and `shared/buildings.json` from an [OpenStreetMap extract](https://github.com/interline-io/planetutils/blob/master/examples/san-francisco-downtown.osm.pbf).

The food photos are stand-ins, not this sample kitchen's dishes. They are cropped and colour-adjusted, and used under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/):

- [Pizza](https://www.flickr.com/photos/andreanna/2837852339), Andreanna Moya Photography
- [Pizza margherita](https://www.flickr.com/photos/iwashitashoichi/22132311531), Shoichi Iwashita
- [Roasted vegetable tart](https://www.flickr.com/photos/wordridden/9147387), Jessica Spengler
- [Andrew's Special from Il Cane Rosso](https://www.flickr.com/photos/travelista/5664895734), The Travelista
- [Senegal 13](https://www.flickr.com/photos/buenosairesprensa/5818064717), Gobierno de la Ciudad de Buenos Aires
- [Chicken Wings Plated with Sauce](https://www.flickr.com/photos/caboosespiceco/10350252303), Caboose Spice & Company
- [Formosa Oolong Tea + Garlic Bread](https://www.flickr.com/photos/u-suke/5322867591), Yusuke Kawasaki
- [Banquet Iced Beverage](https://www.flickr.com/photos/dinnerseries/14741663680), Didriks
- [Cold Brew Coffee](https://www.flickr.com/photos/photo-digest/12905000284), media.digest
- [Water bottle](https://www.flickr.com/photos/rorybe/20376141224), Rory Harnden

The vehicle pictures are renders of the project's own vehicle design.
