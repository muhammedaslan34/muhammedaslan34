// Captures fresh screenshots of the featured product websites into assets/screens/.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const sites = {
  hotelme: "https://hotelme.net",
  pixeloud: "https://pixeloud.com",
  stockpik: "https://www.stockpik.net",
};

await mkdir("assets/screens", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

for (const [name, url] of Object.entries(sites)) {
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `assets/screens/${name}.png` });
    console.log(`✓ ${name}`);
  } catch (err) {
    console.warn(`✗ ${name}: ${err.message}`); // keep the previous screenshot
  }
}
await browser.close();
