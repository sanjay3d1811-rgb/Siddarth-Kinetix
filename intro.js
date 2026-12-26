(() => {
  "use strict";

  const intro = document.getElementById("sk-intro");
  const video = document.getElementById("sk-intro-video");
  const flyMark = document.getElementById("sk-fly-mark");
  const headerMark = document.getElementById("header-sk-mark");
  const leftCopy = document.getElementById("hero-left-panel");

  function revealHome() {
    document.body.classList.remove("is-intro-active");
    if (leftCopy) leftCopy.classList.add("is-revealed");
    if (headerMark) headerMark.classList.add("is-landed");
  }

  if (!intro) {
    revealHome();
    return;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let transitioned = false;

  if (reduced) {
    intro.classList.add("is-done");
    revealHome();
    return;
  }

  document.body.classList.add("is-intro-active");
  if (headerMark) headerMark.classList.remove("is-landed");

  function flyToCorner() {
    if (transitioned) return;
    transitioned = true;

    try { if (video) video.pause(); } catch {}

    // Measure final top-left header logo spot
    const targetRect = headerMark
      ? headerMark.getBoundingClientRect()
      : { left: 24, top: 14, width: 34, height: 34 };

    // Start SK mark from centered video logo position
    const startW = Math.min(260, window.innerWidth * 0.42);
    const startX = (window.innerWidth - startW) / 2;
    const startY = (window.innerHeight - startW) / 2 - window.innerHeight * 0.04;

    if (flyMark) {
      flyMark.style.width = `${startW}px`;
      flyMark.style.height = `${startW}px`;
      flyMark.style.left = `${startX}px`;
      flyMark.style.top = `${startY}px`;
      flyMark.style.opacity = "1";
      flyMark.style.transform = "translate3d(0, 0, 0) scale(1)";
      void flyMark.offsetWidth;
    }

    // Fade black intro stage smoothly to reveal pure white website behind flying SK logo
    intro.classList.add("is-fading-bg");

    requestAnimationFrame(() => {
      if (flyMark) {
        const dx = targetRect.left - startX;
        const dy = targetRect.top - startY;
        const scale = targetRect.width / Math.max(1, startW);
        flyMark.classList.add("is-flying");
        flyMark.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
      }
    });

    // As SK lands inside the top-left header slot, cross-fade to the crisp black header SK mark
    setTimeout(() => {
      if (headerMark) headerMark.classList.add("is-landed");
      if (flyMark) flyMark.style.opacity = "0";
      document.body.classList.remove("is-intro-active");
      if (leftCopy) leftCopy.classList.add("is-revealed");
    }, 680);

    setTimeout(() => {
      intro.classList.add("is-done");
    }, 1050);
  }

  // Trigger fly-to-corner automatically as soon as video completes
  if (video) {
    video.addEventListener("ended", flyToCorner);
    video.addEventListener("error", () => setTimeout(flyToCorner, 350));

    // Attempt immediate muted autoplay; fallback gracefully if blocked
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        setTimeout(flyToCorner, 1200);
      });
    }
  }

  // Safety cap so visitors never wait too long (169921.mp4 is 8s)
  setTimeout(flyToCorner, 9200);

  // Click or press Skip keys to jump straight into the SK corner animation
  intro.addEventListener("click", flyToCorner);
  window.addEventListener("keydown", (e) => {
    if (!transitioned && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) {
      flyToCorner();
    }
  });
})();
