(() => {
  "use strict";

  const PRODUCTS = [
    {
      id: "headphones",
      code: "01 / 04",
      label: "Headphones",
      quote: "Slip them on and the noise disappears—\njust warm, studio-pure sound wrapping every beat.",
      folder: "frames/headphones",
      startFrame: 1,
      endFrame: 192,
      total: 192,
      textColor: "#6f513b",
      cloneSparkle: true,
      cloneVeo: true,
    },
    {
      id: "perfume",
      code: "02 / 04",
      label: "Perfumes",
      quote: "One whisper lingers long after you leave—\nbold, magnetic elegance bottled in crystal.",
      folder: "frames/perfume",
      startFrame: 100,
      endFrame: 192,
      total: 93,
      textColor: "#3e5d82",
      cloneSparkle: false,
      cloneVeo: true,
    },
    {
      id: "watch",
      code: "03 / 04",
      label: "Watches",
      quote: "Crafted to command every passing second—\nprecision on your wrist that speaks without a word.",
      folder: "frames/watch",
      startFrame: 1,
      endFrame: 192,
      total: 192,
      textColor: "#7a5647",
      cloneSparkle: true,
      cloneVeo: true,
    },
    {
      id: "shoe",
      code: "04 / 04",
      label: "Sneakers",
      quote: "Weightless energy beneath every single stride—\nbuilt to turn heads before you reach the finish.",
      folder: "frames/shoe",
      startFrame: 1,
      endFrame: 192,
      total: 192,
      textColor: "#8c5a2b",
      cloneSparkle: true,
      cloneVeo: true,
    },
  ];

  const stage = document.getElementById("scroll-stage");
  const canvasWrap = document.getElementById("canvas-bg-wrap");
  const canvas = document.getElementById("frame-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const preloader = document.getElementById("preloader");
  const preloaderFill = document.getElementById("preloader-fill");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const switchLoader = document.getElementById("switch-loader");
  const switchLoaderFill = document.getElementById("switch-loader-fill");
  const scrollProgressFill = document.getElementById("scroll-progress-fill");
  const categoryTitle = document.getElementById("category-title");
  const topCategoryCode = document.getElementById("top-category-code");
  const productQuoteEl = document.getElementById("product-quote");
  const heroLeftPanel = document.getElementById("hero-left-panel");
  const thumbBtns = Array.from(document.querySelectorAll(".thumb-btn"));

  const cache = PRODUCTS.map((p) => ({
    images: new Array(p.total).fill(null),
    loaded: new Array(p.total).fill(false),
    loadedCount: 0,
    loadingPromise: null,
    keyPromise: null,
    complete: false,
  }));

  let activeIndex = 0;
  let preloaderDismissed = false;
  let isSwitching = false;
  let switchToken = 0;

  let viewportW = window.innerWidth;
  let viewportH = window.innerHeight;
  let targetProgress = 0;
  let smoothProgress = 0;
  let lastRenderedProduct = -1;
  let lastRenderedFrame = -1;
  let lastCanvasPixelW = 0;
  let lastCanvasPixelH = 0;
  let cursorHoverActive = false;
  let cursorNormX = 0;
  let cursorNormY = 0;
  let targetNormX = 0;
  let targetNormY = 0;

  if (stage) {
    stage.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      cursorHoverActive = true;
      targetNormX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetNormY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    }, { passive: true });
    stage.addEventListener("pointerleave", () => {
      cursorHoverActive = false;
      targetNormX = 0;
      targetNormY = 0;
    });
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  function framePath(product, frameIdx) {
    const fileNumber = product.startFrame + frameIdx;
    return `${product.folder}/ezgif-frame-${String(fileNumber).padStart(3, "0")}.jpg`;
  }

  function getScrollMax() {
    return Math.max(1, stage.offsetHeight - window.innerHeight);
  }

  function getStageProgress() {
    const rect = stage.getBoundingClientRect();
    return clamp(-rect.top / getScrollMax(), 0, 1);
  }

  function applyTheme(index) {
    const product = PRODUCTS[index];
    document.documentElement.style.setProperty("--text-color", product.textColor);
    if (categoryTitle) categoryTitle.textContent = product.label;
    if (topCategoryCode) topCategoryCode.textContent = product.code;
    if (productQuoteEl) productQuoteEl.innerHTML = product.quote.replace(/\n/g, "<br />");

    thumbBtns.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === index);
      btn.setAttribute("aria-pressed", String(i === index));
    });
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;
    canvas.width = Math.round(viewportW * dpr);
    canvas.height = Math.round(viewportH * dpr);
    canvas.style.width = `${viewportW}px`;
    canvas.style.height = `${viewportH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastRenderedFrame = -1;
    drawCurrentFrame(true);
  }

  function findBestFrame(pIdx, frameIdx) {
    const entry = cache[pIdx];
    const total = PRODUCTS[pIdx].total;
    if (entry.loaded[frameIdx] && entry.images[frameIdx]) {
      return entry.images[frameIdx];
    }
    for (let offset = 1; offset < total; offset++) {
      const fwd = frameIdx + offset;
      if (fwd < total && entry.loaded[fwd] && entry.images[fwd]) {
        return entry.images[fwd];
      }
      const bwd = frameIdx - offset;
      if (bwd >= 0 && entry.loaded[bwd] && entry.images[bwd]) {
        return entry.images[bwd];
      }
    }
    return null;
  }

  function cloneOutWatermarks(img, product, dx, dy, drawW, drawH) {
    const iw = img.naturalWidth || 1280;
    const ih = img.naturalHeight || 720;
    const sx = drawW / iw;
    const sy = drawH / ih;

    if (product.cloneSparkle) {
      ctx.drawImage(
        img,
        1200, 562, 72, 74,
        dx + 1126 * sx, dy + 562 * sy, 72 * sx, 74 * sy
      );
    }
    if (product.cloneVeo) {
      ctx.drawImage(
        img,
        1188, 688, 42, 30,
        dx + 1234 * sx, dy + 688 * sy, 42 * sx, 30 * sy
      );
    }
  }

  function drawFrameFrameless(img, product) {
    const cw = viewportW;
    const ch = viewportH;
    const iw = img.naturalWidth || 1280;
    const ih = img.naturalHeight || 720;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);

    // Scroll-linked zoom in & zoom out curve: 0.94 -> 1.15 -> 0.96 across scroll progress
    const scrollZoom = 0.94 + Math.sin(smoothProgress * Math.PI) * 0.21;
    // Cursor-move subtle zoom boost on desktop
    const hoverZoom = cursorHoverActive ? 1.045 : 1.0;
    const totalZoom = scrollZoom * hoverZoom;

    // Position product slightly right on desktop so left-side Brand + Product + Quote sit cleanly beside it
    const isDesktop = cw >= 920;
    const safeHeight = ch * (isDesktop ? 0.68 : 0.56) * totalZoom;
    const safeWidth = cw * (isDesktop ? 0.68 : 0.94) * totalZoom;
    const imgAspect = iw / ih;

    let drawW;
    let drawH;
    if (safeWidth / safeHeight > imgAspect) {
      drawH = safeHeight;
      drawW = drawH * imgAspect;
    } else {
      drawW = safeWidth;
      drawH = drawW / imgAspect;
    }

    const panX = cursorHoverActive ? cursorNormX * 16 : 0;
    const panY = cursorHoverActive ? cursorNormY * 9 : 0;

    const centerTargetX = isDesktop ? cw * 0.61 : cw * 0.5;
    const dx = centerTargetX - drawW / 2 - panX;
    const dy = (ch - drawH) / 2 + (isDesktop ? ch * 0.01 : ch * 0.08) - panY;

    ctx.drawImage(img, dx, dy, drawW, drawH);
    cloneOutWatermarks(img, product, dx, dy, drawW, drawH);

    // Seamless edge feather into pure white studio background
    const leftGrad = ctx.createLinearGradient(dx, 0, dx + drawW * 0.16, 0);
    leftGrad.addColorStop(0, "#ffffff");
    leftGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(dx - 2, dy - 2, drawW * 0.17, drawH + 4);

    const rightGrad = ctx.createLinearGradient(dx + drawW, 0, dx + drawW * 0.84, 0);
    rightGrad.addColorStop(0, "#ffffff");
    rightGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rightGrad;
    ctx.fillRect(dx + drawW * 0.83, dy - 2, drawW * 0.17 + 2, drawH + 4);

    const topGrad = ctx.createLinearGradient(0, dy, 0, dy + drawH * 0.16);
    topGrad.addColorStop(0, "#ffffff");
    topGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(dx - 2, dy - 2, drawW + 4, drawH * 0.17);

    const botGrad = ctx.createLinearGradient(0, dy + drawH, 0, dy + drawH * 0.84);
    botGrad.addColorStop(0, "#ffffff");
    botGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(dx - 2, dy + drawH * 0.83, drawW + 4, drawH * 0.17 + 2);
  }

  function drawCurrentFrame(force = false) {
    const product = PRODUCTS[activeIndex];
    const frameIndex = clamp(
      Math.round(smoothProgress * (product.total - 1)),
      0,
      product.total - 1
    );

    if (
      !force &&
      activeIndex === lastRenderedProduct &&
      frameIndex === lastRenderedFrame &&
      canvas.width === lastCanvasPixelW &&
      canvas.height === lastCanvasPixelH
    ) {
      return;
    }

    const img = findBestFrame(activeIndex, frameIndex);
    if (!img) return;

    drawFrameFrameless(img, product);
    lastRenderedProduct = activeIndex;
    lastRenderedFrame = frameIndex;
    lastCanvasPixelW = canvas.width;
    lastCanvasPixelH = canvas.height;
  }

  function tick() {
    if (!isSwitching) {
      targetProgress = getStageProgress();
      const lerpFactor = prefersReducedMotion ? 1 : 0.14;
      const diff = targetProgress - smoothProgress;

      if (Math.abs(diff) < 0.00025) {
        smoothProgress = targetProgress;
      } else {
        smoothProgress += diff * lerpFactor;
      }

      const prevNX = cursorNormX;
      const prevNY = cursorNormY;
      cursorNormX += (targetNormX - cursorNormX) * 0.1;
      cursorNormY += (targetNormY - cursorNormY) * 0.1;
      const movedCursor =
        Math.abs(cursorNormX - prevNX) > 0.001 ||
        Math.abs(cursorNormY - prevNY) > 0.001;

      drawCurrentFrame(movedCursor);
      scrollProgressFill.style.width = `${(smoothProgress * 100).toFixed(2)}%`;
    }
    requestAnimationFrame(tick);
  }

  function dismissPreloader() {
    if (preloaderDismissed) return;
    preloaderDismissed = true;
    preloader.classList.add("is-hidden");
  }

  function updateProgressUI(pIdx) {
    const entry = cache[pIdx];
    const pct = Math.round((entry.loadedCount / PRODUCTS[pIdx].total) * 100);

    if (pIdx === 0 && !preloaderDismissed) {
      preloaderFill.style.width = `${pct}%`;
      if ((entry.loaded[0] && entry.loadedCount >= 24) || entry.complete) {
        dismissPreloader();
      }
    }

    if (pIdx === activeIndex) {
      switchLoaderFill.style.width = `${pct}%`;
      if (entry.complete) {
        switchLoader.classList.remove("is-visible");
      }
    }
  }

  function loadSingleFrame(pIdx, frameIdx) {
    const entry = cache[pIdx];
    if (entry.images[frameIdx] || entry.loaded[frameIdx]) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.src = framePath(PRODUCTS[pIdx], frameIdx);
      img.onload = () => {
        entry.images[frameIdx] = img;
        entry.loaded[frameIdx] = true;
        entry.loadedCount++;
        if (entry.loadedCount >= PRODUCTS[pIdx].total) entry.complete = true;
        if (pIdx === activeIndex && frameIdx === 0) {
          drawCurrentFrame(true);
        }
        updateProgressUI(pIdx);
        resolve();
      };
      img.onerror = () => {
        entry.loaded[frameIdx] = true;
        entry.loadedCount++;
        if (entry.loadedCount >= PRODUCTS[pIdx].total) entry.complete = true;
        updateProgressUI(pIdx);
        resolve();
      };
    });
  }

  async function loadQueue(pIdx, indices, concurrency) {
    let cursor = 0;
    async function worker() {
      while (cursor < indices.length) {
        const idx = indices[cursor++];
        await loadSingleFrame(pIdx, idx);
      }
    }
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  }

  function preloadKeyframes(pIdx) {
    const entry = cache[pIdx];
    if (entry.keyPromise) return entry.keyPromise;
    const total = PRODUCTS[pIdx].total;
    const keys = [0];
    for (let i = 8; i < total; i += 8) keys.push(i);
    if (keys[keys.length - 1] !== total - 1) keys.push(total - 1);

    entry.keyPromise = loadSingleFrame(pIdx, 0).then(() =>
      loadQueue(pIdx, keys.slice(1), 6)
    );
    return entry.keyPromise;
  }

  function preloadProductFull(pIdx, concurrency = 8) {
    const entry = cache[pIdx];
    if (entry.loadingPromise) return entry.loadingPromise;
    const total = PRODUCTS[pIdx].total;

    entry.loadingPromise = (async () => {
      await preloadKeyframes(pIdx);
      const rest = [];
      for (let i = 1; i < total; i++) {
        if (!entry.loaded[i]) rest.push(i);
      }
      await loadQueue(pIdx, rest, concurrency);
      entry.complete = true;
      updateProgressUI(pIdx);
    })();

    return entry.loadingPromise;
  }

  async function warmAdjacentProducts() {
    for (let i = 1; i < PRODUCTS.length; i++) await loadSingleFrame(i, 0);
    for (let i = 1; i < PRODUCTS.length; i++) await preloadKeyframes(i);
  }

  async function goToProduct(nextIndex, direction = 1) {
    const wrapped = (nextIndex + PRODUCTS.length) % PRODUCTS.length;
    if (wrapped === activeIndex) return;

    const token = ++switchToken;
    const switchClass = direction >= 0 ? "is-switching-next" : "is-switching-prev";

    isSwitching = true;
    canvasWrap.classList.add(switchClass);
    if (categoryTitle) categoryTitle.classList.add(switchClass);
    if (heroLeftPanel) heroLeftPanel.classList.add("is-switching");

    const firstFramePromise = loadSingleFrame(wrapped, 0);
    preloadProductFull(wrapped, 10);

    await Promise.all([
      firstFramePromise,
      new Promise((r) => setTimeout(r, prefersReducedMotion ? 0 : 210)),
    ]);

    if (token !== switchToken) return;

    activeIndex = wrapped;
    applyTheme(activeIndex);

    window.scrollTo({ top: 0, behavior: "instant" });
    targetProgress = 0;
    smoothProgress = 0;
    scrollProgressFill.style.width = "0%";
    lastRenderedProduct = -1;
    lastRenderedFrame = -1;
    drawCurrentFrame(true);

    if (!cache[activeIndex].complete) {
      switchLoader.classList.add("is-visible");
      updateProgressUI(activeIndex);
    } else {
      switchLoader.classList.remove("is-visible");
    }

    requestAnimationFrame(() => {
      canvasWrap.classList.remove("is-switching-next", "is-switching-prev");
      if (categoryTitle) categoryTitle.classList.remove("is-switching-next", "is-switching-prev");
      if (heroLeftPanel) heroLeftPanel.classList.remove("is-switching");
      isSwitching = false;
    });
  }

  prevBtn.addEventListener("click", () => goToProduct(activeIndex - 1, -1));
  nextBtn.addEventListener("click", () => goToProduct(activeIndex + 1, 1));

  thumbBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.index, 10);
      goToProduct(idx, idx > activeIndex ? 1 : -1);
    });
  });

  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    if (e.code === "ArrowRight") goToProduct(activeIndex + 1, 1);
    else if (e.code === "ArrowLeft") goToProduct(activeIndex - 1, -1);
  });

  setTimeout(dismissPreloader, 3500);
  window.addEventListener("resize", resizeCanvas);
  applyTheme(0);
  resizeCanvas();

  preloadProductFull(0, 8).then(() => warmAdjacentProducts());
  requestAnimationFrame(tick);
})();
