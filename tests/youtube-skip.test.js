import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright-core";

const script = readFileSync(new URL("../src-tauri/src/youtube_skip.js", import.meta.url), "utf8");

test("click only visible YouTube skip controls via CDP and bound retries", async (t) => {
  const browser = await chromium.launch({ channel: "msedge" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const cdp = await page.context().newCDPSession(page);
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
      document.addEventListener("click", e => {
        if (e.isTrusted) clicks.push(e.target.closest("button, [role=button]")?.id);
      });
    </script>`,
  }));

  async function runSkip() {
    const probe = await page.evaluate(script);
    if (typeof probe?.x === "number" && typeof probe?.y === "number") {
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: probe.x,
        y: probe.y,
        button: "none",
        buttons: 0,
        pointerType: "mouse",
      });
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: probe.x,
        y: probe.y,
        button: "left",
        buttons: 1,
        clickCount: 1,
        pointerType: "mouse",
      });
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: probe.x,
        y: probe.y,
        button: "left",
        buttons: 0,
        clickCount: 1,
        pointerType: "mouse",
      });
    }
    return probe.status;
  }

  async function check(change, count) {
    await page.evaluate(change);
    await runSkip();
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
  assert.equal(await runSkip(), "clicked");
  await check("window.now += 1000", 3);
  await check("window.now += 1100", 4);
  await check("window.now += 3000", 4);
  assert.equal(await runSkip(), "manual");
  await check("skip.remove()", 4);
  assert.equal(await runSkip(), "waiting");
  await check(`document.querySelector(".video-ads").innerHTML =
    '<div role="button" class="ytp-skip-ad-button" id="skip">Skip</div>'`, 5);
  await page.evaluate(() => {
    const player = document.querySelector(".html5-video-player");
    const button = document.getElementById("skip");
    button.innerHTML = '<span style="display:block">Skip ad</span>';
    const text = button.firstChild;
    let pressed = false;
    text.onmousedown = (e) => { if (e.isTrusted) pressed = true; };
    text.onmouseup = (e) => {
      if (e.isTrusted && pressed) {
        player.classList.remove("ad-interrupting");
        button.remove();
      }
    };
    window.now += 2100;
  });
  assert.equal(await runSkip(), "retry");
  assert.equal(await runSkip(), "ended");
  await check("window.now += 4000", 5);
  assert.equal(await runSkip(), "ready");
  await page.goto("https://www.youtube.com.example.org/");
  await check("void 0", 0);
});
