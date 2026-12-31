import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright-core";

const script = readFileSync(new URL("../src-tauri/src/youtube_skip.js", import.meta.url), "utf8");

test("only click a visible, enabled YouTube skip button once per appearance", async (t) => {
  const browser = await chromium.launch({ channel: "msedge" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  // Serve all requests locally, including those on the simulated YouTube origin.
  await page.route("**/*", route => route.fulfill({
    contentType: "text/html",
    body: `<div id="movie_player" class="ad-showing">
      <button class="ytp-ad-skip-button" hidden>Old skip</button>
      <button class="ytp-skip-ad-button" id="skip"><span>건너뛰기</span></button>
      <button>Learn more</button>
    </div>
    <script>
      window.clicks = [];
      document.addEventListener("click", e => clicks.push(e.target.id));
    </script>`,
  }));

  async function check(change, count) {
    await page.evaluate(change);
    await page.evaluate(script);
    assert.deepEqual(await page.evaluate("clicks"), Array(count).fill("skip"), change);
  }

  await page.goto("https://www.youtube.com/watch?v=test");
  await check("skip.disabled = true", 0);
  await check("skip.disabled = false; skip.hidden = true", 0);
  await check("skip.hidden = false; skip.style.opacity = 0", 0);
  await check("skip.style.opacity = 1; skip.ariaDisabled = 'true'", 0);
  await check("skip.ariaDisabled = 'false'; movie_player.className = ''", 0);
  await check("movie_player.className = 'ad-showing'; skip.style.pointerEvents = 'none'", 0);
  await check("skip.style.pointerEvents = 'auto'", 1);
  await check("void 0", 1);
  await check("skip.hidden = true", 1);
  await check("skip.hidden = false", 2);
  await page.goto("https://www.youtube.com.example.org/");
  await check("void 0", 0);
});
