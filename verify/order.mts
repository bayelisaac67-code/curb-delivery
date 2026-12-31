// Orders from the live site in a Revyl cloud browser, the way a customer would,
// and checks what the screen says. The run keeps a recording.
//   npx @revyl/verify login   (once)
//   node verify/order.mts
import { mkdirSync } from "node:fs";
import { open } from "@revyl/verify";

mkdirSync(".verify", { recursive: true });
const s = await open("phone");
try {
  await s.validation("The page shows a food menu with prices and a box for typing an order");
  await s.type({ target: "Order text box at the bottom" }, "a small margherita pizza and a water to Powell Street Station");
  await s.pressKey("enter");
  await s.validation("The order lists one small margherita pizza and one water, going to Powell Street Station");
  await s.tap({ target: "Place order button" });
  await s.validation("A four-digit pickup code is shown");
  await s.screenshot({ path: ".verify/driving.png" });
  await s.instruction("Wait until the page says the vehicle is here, then enter the pickup code shown on the page using the on-screen keypad");
  await s.validation("The page says the doors are open");
  await s.screenshot({ path: ".verify/open.png" });
  await s.instruction("Press Shut the doors");
} finally { await s.close(); }
