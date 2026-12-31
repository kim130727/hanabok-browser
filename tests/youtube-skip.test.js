import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright-core";

const script = readFileSync(new URL("../src-tauri/src/youtube_skip.js", import.meta.url), "utf8");

test("click only visible YouTube skip controls and bound retries", async (t) => {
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
  await page.evaluate(() => {
    document.querySelector("#movie_player").outerHTML = `
      <div class="html5-video-player ad-interrupting">
        <div class="video-ads">
          <button>광고 정보</button>
          <button id="skip" aria-label="광고 건너뛰기">→</button>
        </div>
      </div>`;
    window.now = 100;
    performance.now = () => window.now;
  });
  assert.equal(await page.evaluate(script), "clicked");
  await check("window.now += 1000", 3);
  await check("window.now += 1100", 4);
  await check("window.now += 3000", 4);
  assert.equal(await page.evaluate(script), "manual");
  await check("skip.remove()", 4);
  assert.equal(await page.evaluate(script), "waiting");
  await check(`document.querySelector(".video-ads").innerHTML =
    '<div role="button" class="ytp-skip-ad-button" id="skip">Skip</div>'`, 5);
  await page.evaluate(() => {
    const player = document.querySelector(".html5-video-player");
    const button = document.getElementById("skip");
    button.innerHTML = '<span style="display:block">Skip ad</span>';
    const text = button.firstChild;
    let pressed = false;
    text.onmousedown = () => { pressed = true; };
    text.onmouseup = () => {
      if (pressed) {
        player.classList.remove("ad-interrupting");
        button.remove();
      }
    };
    window.now += 2100;
  });
  assert.equal(await page.evaluate(script), "retry");
  assert.equal(await page.evaluate(script), "ended");
  await check("window.now += 4000", 5);
  assert.equal(await page.evaluate(script), "ready");
  await page.goto("https://www.youtube.com.example.org/");
  await check("void 0", 0);
});
