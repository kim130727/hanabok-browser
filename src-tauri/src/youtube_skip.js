(() => {
  if (window !== window.top || document.hidden ||
      !["https://www.youtube.com", "https://youtube.com"].includes(location.origin)) return;

  const player = document.querySelector("#movie_player.ad-showing");
  const buttons = player?.querySelectorAll(
    "button.ytp-skip-ad-button, button.ytp-ad-skip-button-modern, button.ytp-ad-skip-button"
  );
  const key = Symbol.for("hanabok.lastSkipButton");
  for (const button of buttons ?? []) {
    if (button.matches(":disabled") ||
        button.closest('[hidden], [inert], [aria-disabled="true"], [aria-hidden="true"]') ||
        !button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;

    const rect = button.getBoundingClientRect();
    const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    if (!target || !button.contains(target)) continue;
    if (window[key] === button) return;
    window[key] = button;
    button.click();
    return;
  }
  delete window[key];
})();
