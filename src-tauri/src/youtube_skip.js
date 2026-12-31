(() => {
  if (window !== window.top || document.hidden) return "inactive";
  if (!["https://www.youtube.com", "https://youtube.com"].includes(location.origin)) return "outside";

  const key = Symbol.for("hanabok.lastSkipButton");
  const player = document.querySelector("#movie_player, .html5-video-player");
  const previous = window[key];
  const now = performance.now();
  if (!player || !player.matches(".ad-showing, .ad-interrupting")) {
    if (previous && previous.player === player && previous.url === location.href &&
        now - previous.time < 7500) {
      previous.ended ??= now;
      if (now - previous.ended < 3500) return "ended";
    }
    delete window[key];
    return player ? "ready" : "player";
  }

  const selectors = [
    ".ytp-skip-ad-button", ".ytp-ad-skip-button-modern", ".ytp-ad-skip-button",
    ".ytp-skip-ad-button__text", ".ytp-ad-skip-button-text",
    ".ytp-ad-skip-button-container button", ".ytp-skip-ad-button-container button",
    ".video-ads button", ".video-ads [role=button]",
  ];
  for (const node of player.querySelectorAll(selectors.join(","))) {
    const button = node.closest("button, [role=button]") ?? node.closest(
      ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button"
    );
    if (!button || !player.contains(button)) continue;
    const label = (button.getAttribute("aria-label") || button.innerText || "").trim();
    if (!button.matches(".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button") &&
        !/^(?:광고\s*)?건너뛰기$|^skip(?: ads?)?$/i.test(label)) continue;
    if (button.matches(":disabled, [disabled]") ||
        button.closest('[hidden], [inert], [aria-disabled="true"], [aria-hidden="true"]') ||
        !button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;

    const rect = button.getBoundingClientRect();
    const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    if (!target || !button.contains(target)) continue;

    // A first click during a player transition may leave the same control visible.
    const same = previous?.player === player && !previous.ended && previous.url === location.href;
    if (same && now - previous.time < 2000) return previous.retried ? "retry" : "clicked";
    if (same && previous.retried) return "manual";
    window[key] = { player, url: location.href, time: now, retried: same };
    if (!same) {
      button.click();
      return "clicked";
    }

    // Some controls handle the press on a child element, not the outer button.
    // Stay inside the visible skip control even if a handler changes the page.
    const clientX = rect.x + rect.width / 2;
    const clientY = rect.y + rect.height / 2;
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      if (!player.matches(".ad-showing, .ad-interrupting") ||
          !button.contains(target) || !button.isConnected ||
          button.matches(":disabled, [aria-disabled=true]") ||
          document.elementFromPoint(clientX, clientY) !== target) break;
      const EventType = type.startsWith("pointer") ? PointerEvent : MouseEvent;
      target.dispatchEvent(new EventType(type, {
        view: window, bubbles: true, cancelable: true, composed: true, clientX, clientY,
        buttons: type.endsWith("down") ? 1 : 0, pointerType: "mouse", isPrimary: true,
      }));
    }
    return "retry";
  }
  delete window[key];
  return "waiting";
})();
