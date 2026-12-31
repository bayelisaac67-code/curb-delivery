import { defineConfig } from "@revyl/verify";

// Revyl opens the public site in a cloud browser at a phone's size.
export default defineConfig({
  targets: {
    phone: { platform: "web", app: { url: process.env.SITE_URL ?? "https://bayelisaac67-code.github.io/curb-delivery/" }, viewport: { width: 390, height: 844 } },
  },
});
