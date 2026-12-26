(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isFinePointer = window.matchMedia("(pointer: fine)").matches;

  // 1. Clean scroll reveal for below-the-fold sections
  const revealEls = document.querySelectorAll(".reveal-on-scroll");
  if (revealEls.length) {
    if ("IntersectionObserver" in window && !reducedMotion) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-in"));
    }
  }

  // 2. Cursor-Move Zoom & Pan Effect on Gallery images and video thumbnails
  function bindCursorZoom(mediaEl) {
    if (mediaEl.dataset.zoomBound === "1") return;
    mediaEl.dataset.zoomBound = "1";

    mediaEl.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || reducedMotion) return;
      const overlay = mediaEl.querySelector(".video-poster-overlay");
      if (overlay && overlay.classList.contains("is-playing")) {
        mediaEl.style.setProperty("--cursor-zoom", "1");
        mediaEl.style.setProperty("--zoom-x", "50%");
        mediaEl.style.setProperty("--zoom-y", "50%");
        return;
      }
      const rect = mediaEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const py = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      mediaEl.style.setProperty("--zoom-x", `${px.toFixed(1)}%`);
      mediaEl.style.setProperty("--zoom-y", `${py.toFixed(1)}%`);
      mediaEl.style.setProperty("--cursor-zoom", "1.12");
    });

    mediaEl.addEventListener("pointerleave", () => {
      mediaEl.style.setProperty("--cursor-zoom", "1");
      mediaEl.style.setProperty("--zoom-x", "50%");
      mediaEl.style.setProperty("--zoom-y", "50%");
    });
  }

  function scanAndBindZoom() {
    document.querySelectorAll(".gallery-media").forEach(bindCursorZoom);
  }
  scanAndBindZoom();

  if ("MutationObserver" in window) {
    const mo = new MutationObserver(() => scanAndBindZoom());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  // 3. Scroll-Linked Zoom In & Out on Gallery Images
  if (!reducedMotion) {
    let scrollTicking = false;
    function updateScrollZoom() {
      scrollTicking = false;
      const vh = window.innerHeight || 1;
      const midY = vh * 0.5;
      document.querySelectorAll(".gallery-media").forEach((mediaEl) => {
        const overlay = mediaEl.querySelector(".video-poster-overlay");
        if (overlay && overlay.classList.contains("is-playing")) {
          mediaEl.style.setProperty("--scroll-zoom", "1");
          return;
        }
        const rect = mediaEl.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) return;
        const elCenter = rect.top + rect.height * 0.5;
        const dist = Math.min(1, Math.abs(elCenter - midY) / (vh * 0.72));
        const curve = Math.cos(dist * Math.PI * 0.5);
        const zoom = 0.96 + curve * 0.13;
        mediaEl.style.setProperty("--scroll-zoom", zoom.toFixed(3));
      });
    }

    const onScroll = () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollZoom);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    updateScrollZoom();
  }

  // 4. Sleek Cursor-Move Animation (silky trailing halo ring + subtle ambient spotlight)
  if (!isFinePointer || reducedMotion) return;

  const trailRing = document.createElement("div");
  trailRing.className = "sk-cursor-ring";
  trailRing.setAttribute("aria-hidden", "true");

  const trailCanvas = document.createElement("canvas");
  trailCanvas.className = "sk-cursor-trail";
  trailCanvas.setAttribute("aria-hidden", "true");

  document.body.appendChild(trailCanvas);
  document.body.appendChild(trailRing);

  const tctx = trailCanvas.getContext("2d");
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeTrail() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    trailCanvas.width = Math.round(vw * dpr);
    trailCanvas.height = Math.round(vh * dpr);
    trailCanvas.style.width = `${vw}px`;
    trailCanvas.style.height = `${vh}px`;
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeTrail();
  window.addEventListener("resize", resizeTrail);

  let mx = vw / 2;
  let my = vh / 2;
  let rx = mx;
  let ry = my;
  let active = false;
  const sparks = [];

  const interactiveSel = "a, button, input, select, textarea, .gallery-media, .thumb-btn, .arrow-btn";

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const dx = e.clientX - mx;
      const dy = e.clientY - my;
      mx = e.clientX;
      my = e.clientY;
      if (!active) {
        active = true;
        trailRing.classList.add("is-visible");
      }

      const isOver = Boolean(e.target.closest(interactiveSel));
      trailRing.classList.toggle("is-hover", isOver);

      if (Math.hypot(dx, dy) > 2.2) {
        sparks.push({
          x: mx,
          y: my,
          vx: (Math.random() - 0.5) * 0.7 - dx * 0.04,
          vy: (Math.random() - 0.5) * 0.7 - dy * 0.04,
          r: 1.8 + Math.random() * 2.2,
          alpha: 0.42,
        });
        if (sparks.length > 36) sparks.shift();
      }
    },
    { passive: true }
  );

  document.addEventListener("mouseleave", () => {
    active = false;
    trailRing.classList.remove("is-visible");
  });

  function loop() {
    rx += (mx - rx) * 0.16;
    ry += (my - ry) * 0.16;
    trailRing.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) translate(-50%, -50%)`;

    tctx.clearRect(0, 0, vw, vh);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.alpha -= 0.022;
      if (s.alpha <= 0.01) {
        sparks.splice(i, 1);
        continue;
      }
      tctx.fillStyle = `rgba(17, 17, 17, ${s.alpha.toFixed(3)})`;
      tctx.beginPath();
      tctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      tctx.fill();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
