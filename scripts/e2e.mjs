// Orders a pizza in a real browser and picks it up. Run against `npx vite preview`.
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://127.0.0.1:4173", shots = process.argv[3], exe = process.env.CHROME ?? "/usr/bin/google-chrome";
const b = await chromium.launch({ executablePath: exe }), errors = [];
const ok = (c, m) => { console.log(c ? "ok  " : "FAIL", m); if (!c) process.exitCode = 1; };
async function run(name, viewport) {
  const p = await (await b.newContext({ viewport })).newPage();
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && !/fonts|ERR_|Failed to load/.test(m.text()) && errors.push(m.text()));
  const shot = (s) => shots && p.screenshot({ path: `${shots}/${name}-${s}.png` });
  const say = async (t) => { await p.fill("#order", t); await p.keyboard.press("Enter"); };
  await p.goto(base); await p.waitForSelector(".map .road"); await p.waitForTimeout(500); await shot("1-start");
  await say("large pepperoni pizza, wings and two colas"); await p.waitForSelector(".cart"); await p.waitForTimeout(300);
  ok((await p.textContent(".checkout")).includes("Place") === false, `${name}: won't offer checkout without a place`);
  await p.locator(".map").click({ position: { x: Math.round(viewport.width * 0.25), y: 180 } });
  await p.waitForSelector("text=/Delivering to/"); ok(true, `${name}: tapping the map picks a corner: ` + (await p.textContent(".tip")));
  await say("actually to Union Square"); await p.waitForSelector("text=Delivering to Union Square"); await p.waitForTimeout(900); await shot("2-cart");
  await say("place order"); await p.waitForSelector(".ticket strong"); const code = await p.textContent(".ticket strong");
  ok(/^\d{4}$/.test(code), `${name}: got a pickup code`);
  ok(!(await p.locator(".keys button").count()), `${name}: no keypad before arrival`);
  await p.waitForSelector("text=/min to Union Square/", { timeout: 30000 }); await p.waitForTimeout(6000); await shot("3-driving");
  await p.waitForSelector("text=/It's here/", { timeout: 60000 });
  await p.waitForTimeout(1200); await shot("4-arrived");
  const type = async (c) => { for (const k of c) { await p.locator(`.keys button[aria-label="${k}"]`).click(); await p.waitForTimeout(40); } };
  await type(code === "0000" ? "1111" : "0000"); await p.waitForSelector("text=/Wrong code. 4 tries left/"); ok(true, `${name}: wrong code refused`);
  if (name === "wide" && (await p.locator(".other").count())) {
    const v = await (await b.newContext({ viewport: { width: 900, height: 700 } })).newPage(); await v.goto(base + "/" + (await p.getAttribute(".other", "href"))); await v.waitForSelector("text=Enter your pickup code");
    ok(!(await v.innerText("body")).includes(code), "second screen never shows the code");
    for (const k of code) { await v.locator(`.keys button[aria-label="${k}"]`).click(); await v.waitForTimeout(40); }
    await p.waitForSelector("text=Shut the doors"); ok(true, "unlocking on the second screen opens the doors on the first");
  } else { await type(code); await p.waitForSelector("text=Shut the doors"); ok(true, `${name}: right code opens the doors`); }
  await p.waitForTimeout(900); await shot("5-open"); await p.click("text=Shut the doors"); await p.waitForSelector("text=/Picked up/");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways scroll`);
}
await Promise.all([run("wide", { width: 1360, height: 860 }), run("phone", { width: 390, height: 844 })]);
ok(!errors.length, "no page errors " + errors.join(" | ")); await b.close();
