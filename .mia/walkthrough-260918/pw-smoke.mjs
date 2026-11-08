import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage();
await p.goto("http://127.0.0.1:3335/api/health");
console.log("chrome ok:", (await p.textContent("body"))?.slice(0, 60));
await b.close();
