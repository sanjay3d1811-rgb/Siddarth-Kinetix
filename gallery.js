(() => {
  "use strict";

  const filterTabs = Array.from(document.querySelectorAll(".filter-tab"));
  const sections = Array.from(document.querySelectorAll(".gallery-section"));
  const subFiltersWrap = document.getElementById("subheading-filters");
  const gridImages = document.getElementById("grid-images");
  const gridVideos = document.getElementById("grid-videos");
  const gridAds = document.getElementById("grid-ads");
  const adsEmpty = document.getElementById("ads-empty");

  const tabCountAll = document.getElementById("tab-count-all");
  const tabCountImages = document.getElementById("tab-count-images");
  const tabCountVideos = document.getElementById("tab-count-videos");
  const tabCountAds = document.getElementById("tab-count-ads");
  const secCountImages = document.getElementById("section-count-images");
  const secCountVideos = document.getElementById("section-count-videos");
  const secCountAds = document.getElementById("section-count-ads");

  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbTitle = document.getElementById("lightbox-title");
  const lbCount = document.getElementById("lightbox-count");
  const lbClose = document.getElementById("lightbox-close");
  const lbPrev = document.getElementById("lightbox-prev");
  const lbNext = document.getElementById("lightbox-next");

  let activeSection = "all";
  let activeSub = "all";
  let lightboxItems = [];
  let lightboxIndex = 0;

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "";
    const total = Math.round(sec);
    const m = Math.floor(total / 60);
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function bindVideoOverlay(mediaEl) {
    const overlay = mediaEl.querySelector(".video-poster-overlay");
    const video = mediaEl.querySelector("video");
    const durBadge = mediaEl.querySelector(".video-duration-badge");
    if (!overlay || !video || overlay.dataset.bound === "1") return;
    overlay.dataset.bound = "1";

    // Dynamically refresh duration badge from real video metadata when loaded
    video.addEventListener("loadedmetadata", () => {
      const formatted = formatDuration(video.duration);
      if (formatted && durBadge) {
        durBadge.textContent = formatted;
        durBadge.hidden = false;
      }
    });

    overlay.addEventListener("click", () => {
      // Pause any other playing videos for a clean viewing experience
      document.querySelectorAll(".gallery-media video").forEach((other) => {
        if (other !== video && !other.paused) other.pause();
      });
      overlay.classList.add("is-playing");
      video.play().catch(() => {});
    });

    video.addEventListener("ended", () => {
      overlay.classList.remove("is-playing");
    });
  }

  function bindAllVideoOverlays() {
    document.querySelectorAll(".gallery-media--video").forEach(bindVideoOverlay);
  }

  function collectLightboxItems() {
    const cards = Array.from(document.querySelectorAll("[data-lightbox]")).filter((c) => !c.hidden);
    lightboxItems = cards.map((card) => ({
      src: card.dataset.lightbox,
      title: card.dataset.alt || card.querySelector("h3")?.textContent || "Project",
    }));
  }

  function renderLightbox() {
    if (!lightboxItems.length) return;
    const item = lightboxItems[lightboxIndex];
    lbImg.src = item.src;
    lbImg.alt = item.title;
    lbTitle.textContent = item.title;
    lbCount.textContent = `${lightboxIndex + 1} / ${lightboxItems.length}`;
    const showArrows = lightboxItems.length > 1;
    lbPrev.hidden = !showArrows;
    lbNext.hidden = !showArrows;
  }

  function openLightboxBySrc(src) {
    collectLightboxItems();
    const idx = lightboxItems.findIndex((i) => i.src === src);
    lightboxIndex = idx >= 0 ? idx : 0;
    renderLightbox();
    lb.classList.add("is-open");
  }

  function stepLightbox(dir) {
    if (lightboxItems.length < 2) return;
    lightboxIndex = (lightboxIndex + dir + lightboxItems.length) % lightboxItems.length;
    renderLightbox();
  }

  function closeLightbox() { lb.classList.remove("is-open"); }

  lbClose.addEventListener("click", closeLightbox);
  lbPrev.addEventListener("click", () => stepLightbox(-1));
  lbNext.addEventListener("click", () => stepLightbox(1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLightbox(); });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
    if (lb.classList.contains("is-open")) {
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
    }
  });

  function bindLightboxCards() {
    document.querySelectorAll("[data-lightbox]").forEach((card) => {
      if (card.dataset.bound === "1") return;
      card.dataset.bound = "1";
      card.addEventListener("click", () => openLightboxBySrc(card.dataset.lightbox));
    });
  }

  function applyFilters() {
    sections.forEach((sec) => {
      const showSec = activeSection === "all" || sec.dataset.section === activeSection;
      sec.classList.toggle("is-hidden", !showSec);
    });

    document.querySelectorAll(".gallery-card").forEach((card) => {
      const cardSub = (card.dataset.subheading || "").toLowerCase();
      card.hidden = !(activeSub === "all" || cardSub === activeSub.toLowerCase());
    });

    updateCounts();
  }

  function updateCounts() {
    const imgN = Array.from(gridImages.querySelectorAll(".gallery-card")).filter((c) => !c.hidden).length;
    const vidN = Array.from(gridVideos.querySelectorAll(".gallery-card")).filter((c) => !c.hidden).length;
    const adsN = Array.from(gridAds.querySelectorAll(".gallery-card")).filter((c) => !c.hidden).length;
    const allN = imgN + vidN + adsN;

    if (tabCountAll) tabCountAll.textContent = `(${allN})`;
    if (tabCountImages) tabCountImages.textContent = `(${imgN})`;
    if (tabCountVideos) tabCountVideos.textContent = `(${vidN})`;
    if (tabCountAds) tabCountAds.textContent = `(${adsN})`;

    if (secCountImages) secCountImages.textContent = `${imgN} ${imgN === 1 ? "Project" : "Projects"}`;
    if (secCountVideos) secCountVideos.textContent = `${vidN} ${vidN === 1 ? "Project" : "Projects"}`;
    if (secCountAds) secCountAds.textContent = `${adsN} ${adsN === 1 ? "Project" : "Projects"}`;

    if (adsEmpty) adsEmpty.hidden = adsN > 0;
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeSection = tab.dataset.filter;
      filterTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      applyFilters();
    });
  });

  function renderSubheadingChips(subs) {
    subFiltersWrap.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "sub-chip is-active";
    allBtn.dataset.sub = "all";
    allBtn.textContent = "All Products";
    subFiltersWrap.appendChild(allBtn);

    subs.forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sub-chip";
      btn.dataset.sub = name;
      btn.textContent = name;
      subFiltersWrap.appendChild(btn);
    });

    subFiltersWrap.querySelectorAll(".sub-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeSub = chip.dataset.sub;
        subFiltersWrap.querySelectorAll(".sub-chip").forEach((c) => {
          c.classList.toggle("is-active", c === chip);
        });
        applyFilters();
      });
    });
  }

  function getTargetGrid(category) {
    if (category === "videos") return gridVideos;
    if (category === "ads") return gridAds;
    return gridImages;
  }

  function createProjectCard(item) {
    const article = document.createElement("article");
    const isVideo = item.mediaType === "video";
    article.className = isVideo ? "gallery-card gallery-card--video" : "gallery-card";
    article.dataset.uploadedId = item.id;
    article.dataset.subheading = item.subheading || "General";
    if (!isVideo) {
      article.dataset.lightbox = item.url;
      article.dataset.alt = item.title;
    }

    const media = document.createElement("div");
    media.className = isVideo ? "gallery-media gallery-media--video" : "gallery-media";

    if (isVideo) {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      if (item.thumbUrl) video.poster = item.thumbUrl;
      const source = document.createElement("source");
      source.src = item.url;
      source.type = item.url.endsWith(".webm") ? "video/webm" : "video/mp4";
      video.appendChild(source);
      media.appendChild(video);

      const overlay = document.createElement("button");
      overlay.type = "button";
      overlay.className = "video-poster-overlay";
      overlay.setAttribute("aria-label", `Play ${item.title}`);

      if (item.thumbUrl) {
        const posterImg = document.createElement("img");
        posterImg.src = item.thumbUrl;
        posterImg.alt = `${item.title} thumbnail`;
        posterImg.loading = "lazy";
        overlay.appendChild(posterImg);
      } else {
        overlay.classList.add("video-poster-overlay--fallback");
      }

      const playBadge = document.createElement("span");
      playBadge.className = "video-play-badge";
      playBadge.setAttribute("aria-hidden", "true");
      playBadge.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="7,4 20,12 7,20"></polygon></svg>';
      overlay.appendChild(playBadge);

      const durBadge = document.createElement("span");
      durBadge.className = "video-duration-badge";
      durBadge.hidden = true;
      overlay.appendChild(durBadge);

      media.appendChild(overlay);
    } else {
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.title;
      img.loading = "lazy";
      media.appendChild(img);
    }

    const meta = document.createElement("div");
    meta.className = "gallery-meta";
    const left = document.createElement("div");
    const h3 = document.createElement("h3");
    h3.textContent = item.title;
    const subTag = document.createElement("span");
    subTag.className = "card-sub-tag";
    subTag.textContent = item.subheading || "General";
    left.appendChild(h3);
    left.appendChild(subTag);

    const pill = document.createElement("span");
    pill.className = "meta-pill";
    pill.textContent = item.category === "ads" ? "Ad" : isVideo ? "Video" : "View";

    meta.appendChild(left);
    meta.appendChild(pill);
    article.appendChild(media);
    article.appendChild(meta);
    return article;
  }

  async function init() {
    let subs = ["Headphones", "Perfumes", "Watches", "Sneakers"];
    try {
      const sr = await fetch("/api/subheadings", { cache: "no-store" });
      if (sr.ok) {
        const sdata = await sr.json();
        if (Array.isArray(sdata) && sdata.length) subs = sdata;
      }
    } catch {}
    renderSubheadingChips(subs);

    try {
      const br = await fetch("/api/builtin-posters", { cache: "no-store" });
      if (br.ok) {
        const map = await br.json();
        const stamp = Date.now();
        document.querySelectorAll("video[data-builtin-id]").forEach((v) => {
          const id = v.dataset.builtinId;
          if (map && map[id]) {
            const url = `${map[id]}?v=${stamp}`;
            v.poster = url;
            const img = document.querySelector(`img[data-poster-img="${id}"]`);
            if (img) img.src = url;
          }
        });
      }
    } catch {}

    try {
      const pr = await fetch("/api/projects", { cache: "no-store" });
      if (pr.ok) {
        const items = await pr.json();
        if (Array.isArray(items)) {
          items.forEach((item) => {
            getTargetGrid(item.category).prepend(createProjectCard(item));
          });
        }
      }
    } catch {}

    bindAllVideoOverlays();
    bindLightboxCards();
    applyFilters();
  }

  init();
})();
