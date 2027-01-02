(() => {
  if (window !== window.top) return;
  const host = (location.hostname || "").toLowerCase();
  if (host !== "www.youtube.com" && host !== "youtube.com") return;
  if (window.__hanabokYoutubeAdblockInstalled) return;
  window.__hanabokYoutubeAdblockInstalled = true;

  // Controlled from Rust/Shield toggle (default true unless explicitly disabled).
  let disabledBySession = false;
  try {
    disabledBySession = sessionStorage.getItem("__hanabok_shield_disabled") === "1";
  } catch {
    // ignore storage access errors
  }
  if (typeof window.__hanabokShieldEnabled !== "boolean") {
    window.__hanabokShieldEnabled = !disabledBySession;
  }

  const AD_KEYS = [
    "adPlacements",
    "playerAds",
    "adSlots",
    "adBreakHeartbeatParams",
    "adBreakParams",
  ];

  const AD_RENDERER_KEYS = new Set([
    "adSlotRenderer",
    "promotedSparklesWebRenderer",
    "promotedSparklesTextSearchRenderer",
    "displayAdRenderer",
    "bannerPromoRenderer",
    "actionCompanionAdRenderer",
    "companionAdRenderer",
    "inFeedAdLayoutRenderer",
    "statementBannerRenderer",
  ]);

  function isEnabled() {
    return window.__hanabokShieldEnabled !== false;
  }

  function pruneAdFields(obj, depth = 0) {
    if (!obj || typeof obj !== "object" || depth > 8) return obj;
    if (Array.isArray(obj)) {
      for (let i = obj.length - 1; i >= 0; i--) {
        const item = obj[i];
        if (item && typeof item === "object") {
          let isAdItem = false;
          for (const k of Object.keys(item)) {
            if (AD_RENDERER_KEYS.has(k)) {
              isAdItem = true;
              break;
            }
          }
          if (isAdItem) {
            obj.splice(i, 1);
            continue;
          }
          pruneAdFields(item, depth + 1);
        }
      }
      return obj;
    }

    for (const key of AD_KEYS) {
      if (key in obj) {
        if (Array.isArray(obj[key])) {
          obj[key] = [];
        } else {
          delete obj[key];
        }
      }
    }

    for (const key of Object.keys(obj)) {
      if (AD_RENDERER_KEYS.has(key)) {
        delete obj[key];
      } else if (
        key === "playerResponse" ||
        key === "response" ||
        key === "contents" ||
        key === "twoColumnWatchNextResults" ||
        key === "secondaryResults" ||
        key === "results" ||
        key === "richGridRenderer" ||
        key === "sectionListRenderer" ||
        key === "itemSectionRenderer" ||
        key === "richItemRenderer" ||
        key === "content"
      ) {
        pruneAdFields(obj[key], depth + 1);
      }
    }
    return obj;
  }

  // 1. Intercept window.ytInitialPlayerResponse and window.ytInitialData before YouTube reads them.
  function trapGlobal(name) {
    let current = window[name];
    if (current && isEnabled()) {
      pruneAdFields(current);
    }
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: true,
        get() {
          return current;
        },
        set(val) {
          current = val && isEnabled() ? pruneAdFields(val) : val;
        },
      });
    } catch {
      // ignore if non-configurable
    }
  }
  trapGlobal("ytInitialPlayerResponse");
  trapGlobal("ytInitialData");

  // 2. Prune JSON.parse & Response.prototype.json for YouTube player/browse payloads.
  const origJsonParse = JSON.parse;
  JSON.parse = function (text, reviver) {
    const parsed = origJsonParse.call(this, text, reviver);
    if (
      isEnabled() &&
      parsed &&
      typeof parsed === "object" &&
      ("adPlacements" in parsed ||
        "playerAds" in parsed ||
        "adSlots" in parsed ||
        "playerResponse" in parsed)
    ) {
      pruneAdFields(parsed);
    }
    return parsed;
  };

  const origResponseJson = Response.prototype.json;
  Response.prototype.json = function () {
    const url = typeof this.url === "string" ? this.url : "";
    const promise = origResponseJson.call(this);
    if (
      isEnabled() &&
      (url.includes("/youtubei/v1/player") ||
        url.includes("/youtubei/v1/next") ||
        url.includes("/youtubei/v1/browse") ||
        url.includes("/youtubei/v1/search"))
    ) {
      return promise.then((data) => pruneAdFields(data));
    }
    return promise;
  };

  // 3. Cosmetic CSS hiding for YouTube ad containers.
  const AD_CSS = `
    ytd-ad-slot-renderer,
    ytd-in-feed-ad-layout-renderer,
    ytd-display-ad-renderer,
    ytd-promoted-sparkles-web-renderer,
    ytd-promoted-sparkles-text-search-renderer,
    ytd-banner-promo-renderer,
    ytd-action-companion-ad-renderer,
    ytd-companion-slot-renderer,
    ytd-statement-banner-renderer,
    ytd-player-legacy-desktop-watch-ads-renderer,
    #masthead-ad,
    #player-ads,
    #panels > ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],
    .ytp-ad-overlay-container,
    .ytp-ad-text-overlay,
    .ytp-ad-image-overlay,
    .ytp-ad-player-overlay-layout,
    .ytp-ad-module .ytp-ad-overlay-slot {
      display: none !important;
    }
  `;

  function ensureStyle() {
    if (!isEnabled()) {
      document.getElementById("hanabok-shield-ad-css")?.remove();
      return;
    }
    if (document.getElementById("hanabok-shield-ad-css")) return;
    const style = document.createElement("style");
    style.id = "hanabok-shield-ad-css";
    style.textContent = AD_CSS;
    (document.head || document.documentElement)?.appendChild(style);
  }

  // 4. In-player fallback: if an SSAI ad still renders, mute + seek to end + click skip.
  let savedMuted = null;

  function neutralizeActiveAd() {
    if (!isEnabled()) return;
    const player = document.querySelector("#movie_player, .html5-video-player");
    if (!player) return;
    const video = player.querySelector("video");
    const isAd =
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting");

    if (isAd) {
      if (video) {
        if (savedMuted === null) {
          savedMuted = video.muted;
        }
        video.muted = true;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          try {
            video.currentTime = video.duration;
          } catch {
            // ignore seek restrictions
          }
        }
      }
      const skipBtn = player.querySelector(
        ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button"
      );
      if (skipBtn && typeof skipBtn.click === "function") {
        skipBtn.click();
      }
    } else if (savedMuted !== null && video) {
      video.muted = savedMuted;
      savedMuted = null;
    }
  }

  function startObserver() {
    ensureStyle();
    neutralizeActiveAd();
    const root = document.documentElement || document.body;
    if (!root) return;
    const observer = new MutationObserver(() => {
      ensureStyle();
      neutralizeActiveAd();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    window.setInterval(neutralizeActiveAd, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
