import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";

// Mirror validation logic from src/core/youtubeUrl.ts and src-tauri/src/browser.rs
// and also verify the built UI end-to-end against dist/.
const youtubeUrlSource = readFileSync(
  new URL("../src/core/youtubeUrl.ts", import.meta.url),
  "utf8"
);

test("youtubeUrl.ts enforces strict HTTPS watch URL rules matching Rust", () => {
  assert.match(youtubeUrlSource, /parsed\.protocol !== "https:"/);
  assert.match(youtubeUrlSource, /parsed\.username !== "" \|\| parsed\.password !== ""/);
  assert.match(youtubeUrlSource, /parsed\.port !== ""/);
  assert.match(youtubeUrlSource, /parsed\.pathname !== "\/watch"/);
  assert.match(youtubeUrlSource, /vValues\.length !== 1/);
  assert.match(youtubeUrlSource, /\^\[A-Za-z0-9_-\]\{11\}\$/);
});

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function startDistServer(distDir) {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const relPath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = resolve(distDir, relPath);
      if (!filePath.startsWith(distDir)) {
        res.writeHead(403);
        res.end();
        return;
      }
      try {
        const data = readFileSync(filePath);
        const contentType = MIME_TYPES[extname(filePath)] || "application/octet-stream";
        res.writeHead(200, { "Content-Type": contentType });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolveServer({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test("Hanabok Shield UI flow, keyboard focus return, and watch URL gating", async (t) => {
  const distDir = resolve(new URL("../dist", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  const { server, url } = await startDistServer(distDir);
  t.after(() => server.close());

  const browser = await chromium.launch({ channel: "msedge" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(url);

  const shieldTrigger = page.getByRole("button", { name: "Hanabok Shield 열기" });
  await shieldTrigger.click();

  const shieldPanel = page.getByRole("region", { name: "Hanabok Shield" });
  await shieldPanel.waitFor({ state: "visible" });

  // On hanabok://home, FreeTube button must be disabled with guidance
  const openBtn = shieldPanel.getByRole("button", { name: /FreeTube로 열기/ });
  assert.equal(await openBtn.isDisabled(), true);
  assert.equal(await shieldPanel.getByText("영상을 먼저 열어 주세요.").isVisible(), true);
  assert.equal(
    await shieldPanel
      .getByText("별도 앱에서 열립니다. 로그인과 시청 기록은 공유되지 않습니다.")
      .isVisible(),
    true
  );

  // Escape closes the Shield menu and returns focus to the Shield trigger button
  await page.keyboard.press("Escape");
  await shieldPanel.waitFor({ state: "hidden" });
  const focusedLabel = await page.evaluate(
    () => document.activeElement?.getAttribute("aria-label")
  );
  assert.equal(focusedLabel, "Hanabok Shield 열기");

  // Navigate to a valid YouTube watch URL with tracking parameters
  const omnibox = page.getByRole("textbox", { name: "주소 및 검색창" });
  await omnibox.fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&t=42&si=track");
  await omnibox.press("Enter");

  await shieldTrigger.click();
  await shieldPanel.waitFor({ state: "visible" });
  assert.equal(await shieldPanel.getByText("youtube.com").isVisible(), true);
  assert.equal(
    await shieldPanel.getByRole("button", { name: "영상 링크 복사" }).isVisible(),
    true
  );

  // Navigate to spoofed domain -> copy link must disappear and show guidance
  await omnibox.fill("https://www.youtube.com.example.org/watch?v=dQw4w9WgXcQ");
  await omnibox.press("Enter");
  assert.equal(await shieldPanel.getByText("영상을 먼저 열어 주세요.").isVisible(), true);
  assert.equal(
    await shieldPanel.getByRole("button", { name: "영상 링크 복사" }).count(),
    0
  );

  // Navigate to YouTube Shorts -> must be rejected in v1
  await omnibox.fill("https://www.youtube.com/shorts/dQw4w9WgXcQ");
  await omnibox.press("Enter");
  assert.equal(await shieldPanel.getByText("영상을 먼저 열어 주세요.").isVisible(), true);
});

test("youtube_adblock.js prunes YouTube player ad fields and hides ad elements", async (t) => {
  const adblockScript = readFileSync(
    new URL("../src-tauri/src/youtube_adblock.js", import.meta.url),
    "utf8"
  );
  const browser = await chromium.launch({ channel: "msedge" });
  t.after(() => browser.close());
  const page = await browser.newPage();

  await page.addInitScript(adblockScript);
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html>
        <html>
          <body>
            <div id="masthead-ad">Banner Ad</div>
            <ytd-ad-slot-renderer id="slot-ad">Feed Ad</ytd-ad-slot-renderer>
            <div id="movie_player"></div>
            <script>
              window.ytInitialPlayerResponse = {
                videoDetails: { videoId: "dQw4w9WgXcQ" },
                adPlacements: [{ adPlacementRenderer: {} }],
                playerAds: [{ playerLegacyDesktopWatchAdsRenderer: {} }],
                adSlots: [{ adSlotRenderer: {} }],
                adBreakHeartbeatParams: "secret"
              };
              window.parsedPayload = JSON.parse(JSON.stringify({
                adPlacements: [{ id: 1 }],
                playerAds: [{ id: 2 }],
                videoDetails: { title: "Clean Video" }
              }));
            </script>
          </body>
        </html>`,
    })
  );

  await page.goto("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const result = await page.evaluate(() => ({
    initialAds: window.ytInitialPlayerResponse.adPlacements.length,
    initialPlayerAds: window.ytInitialPlayerResponse.playerAds.length,
    initialAdSlots: window.ytInitialPlayerResponse.adSlots.length,
    hasHeartbeat: "adBreakHeartbeatParams" in window.ytInitialPlayerResponse,
    videoId: window.ytInitialPlayerResponse.videoDetails.videoId,
    parsedAds: window.parsedPayload.adPlacements.length,
    parsedTitle: window.parsedPayload.videoDetails.title,
    bannerDisplay: getComputedStyle(document.getElementById("masthead-ad")).display,
    slotDisplay: getComputedStyle(document.getElementById("slot-ad")).display,
  }));

  assert.equal(result.initialAds, 0);
  assert.equal(result.initialPlayerAds, 0);
  assert.equal(result.initialAdSlots, 0);
  assert.equal(result.hasHeartbeat, false);
  assert.equal(result.videoId, "dQw4w9WgXcQ");
  assert.equal(result.parsedAds, 0);
  assert.equal(result.parsedTitle, "Clean Video");
  assert.equal(result.bannerDisplay, "none");
  assert.equal(result.slotDisplay, "none");
});
