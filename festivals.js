(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STORAGE_KEY = "sv_festival_override";

  const FESTIVALS = [
    { id: "auto", label: "Auto (Indian Calendar)", icon: "📅" },
    { id: "christmas", label: "Christmas & New Year", icon: "🎅" },
    { id: "pongal", label: "Pongal / Sankranti", icon: "🪁" },
    { id: "republic", label: "Republic Day", icon: "🇮🇳" },
    { id: "holi", label: "Holi", icon: "🎨" },
    { id: "puthandu", label: "Tamil New Year / Vishu", icon: "🌼" },
    { id: "independence", label: "Independence Day", icon: "🕊️" },
    { id: "onam", label: "Onam", icon: "🌸" },
    { id: "ganesh", label: "Ganesh Chaturthi", icon: "🪔" },
    { id: "navaratri", label: "Navaratri / Dussehra", icon: "🏮" },
    { id: "diwali", label: "Diwali / Deepavali", icon: "🎆" },
    { id: "off", label: "Off", icon: "○" },
  ];

  // Return today's month/day/year in IST (Asia/Kolkata)
  function getISTDate() {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "numeric",
        day: "numeric",
      }).formatToParts(new Date());
      const map = {};
      parts.forEach((p) => { map[p.type] = parseInt(p.value, 10); });
      return { y: map.year, m: map.month, d: map.day };
    } catch {
      const now = new Date();
      return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
    }
  }

  function inRange(m, d, sm, sd, em, ed) {
    const val = m * 100 + d;
    const s = sm * 100 + sd;
    const e = em * 100 + ed;
    return s <= e ? (val >= s && val <= e) : (val >= s || val <= e);
  }

  // Indian Calendar Festival Detector (fixed solar dates + lunar table for 2026–2028)
  function detectIndianFestival() {
    const { y, m, d } = getISTDate();

    // Christmas & New Year window (Dec 20 – Jan 5)
    if (inRange(m, d, 12, 20, 1, 5)) return "christmas";
    // Pongal / Makar Sankranti (Jan 12 – Jan 18)
    if (inRange(m, d, 1, 12, 1, 18)) return "pongal";
    // Republic Day (Jan 24 – Jan 27)
    if (inRange(m, d, 1, 24, 1, 27)) return "republic";
    // Tamil New Year / Vishu / Puthandu (Apr 13 – Apr 16)
    if (inRange(m, d, 4, 13, 4, 16)) return "puthandu";
    // Independence Day (Aug 13 – Aug 16)
    if (inRange(m, d, 8, 13, 8, 16)) return "independence";

    // Lunar festival windows for 2026–2028
    const lunar = {
      2026: [
        { id: "holi", sm: 3, sd: 2, em: 3, ed: 5 },
        { id: "onam", sm: 8, sd: 24, em: 8, ed: 28 },
        { id: "ganesh", sm: 9, sd: 12, em: 9, ed: 16 },
        { id: "navaratri", sm: 10, sd: 11, em: 10, ed: 21 },
        { id: "diwali", sm: 11, sd: 6, em: 11, ed: 12 },
      ],
      2027: [
        { id: "holi", sm: 3, sd: 20, em: 3, ed: 23 },
        { id: "ganesh", sm: 9, sd: 2, em: 9, ed: 6 },
        { id: "onam", sm: 9, sd: 10, em: 9, ed: 14 },
        { id: "navaratri", sm: 9, sd: 30, em: 10, ed: 10 },
        { id: "diwali", sm: 10, sd: 26, em: 11, ed: 1 },
      ],
      2028: [
        { id: "holi", sm: 3, sd: 9, em: 3, ed: 12 },
        { id: "ganesh", sm: 8, sd: 21, em: 8, ed: 25 },
        { id: "onam", sm: 8, sd: 29, em: 9, ed: 2 },
        { id: "navaratri", sm: 9, sd: 18, em: 9, ed: 28 },
        { id: "diwali", sm: 10, sd: 14, em: 10, ed: 20 },
      ],
    };

    const yearList = lunar[y] || [];
    for (const item of yearList) {
      if (inRange(m, d, item.sm, item.sd, item.em, item.ed)) return item.id;
    }

    return "off";
  }

  let activeFestival = "off";

  // Create full-screen non-blocking festival canvas (NO customer widget — admin controls override!)
  const canvas = document.createElement("canvas");
  canvas.className = "sv-festival-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  // State arrays
  let particles = [];
  let specialObjs = [];
  let sparkles = [];
  let santa = null;
  let rafId = null;
  let time = 0;

  const rand = (min, max) => min + Math.random() * (max - min);

  // --- Helper 3D Drawing Routines ---

  // Simple Soft White Snow (NO 3D faceted crystal shapes)
  function draw3DSnowflake(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = p.alpha;

    const r = p.size;
    // Ultra-soft subtle edge so white snow reads cleanly even on bright white areas
    ctx.shadowColor = "rgba(180, 192, 208, 0.35)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;

    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.68, "rgba(246, 248, 252, 0.92)");
    g.addColorStop(1, "rgba(220, 228, 238, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 3D Isometric Wrapped Gift Box
  function draw3DGift(x, y, size, colorMain, colorSide, colorTop, ribbonColor, rot, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(0,0,0,0.16)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;

    const w = size;
    const h = size * 0.78;
    const d = size * 0.36;

    // Front face
    ctx.fillStyle = colorMain;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    // Right 3D side face
    ctx.fillStyle = colorSide;
    ctx.beginPath();
    ctx.moveTo(w / 2, -h / 2);
    ctx.lineTo(w / 2 + d, -h / 2 - d * 0.65);
    ctx.lineTo(w / 2 + d, h / 2 - d * 0.65);
    ctx.lineTo(w / 2, h / 2);
    ctx.closePath();
    ctx.fill();

    // Top 3D face
    ctx.fillStyle = colorTop;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(-w / 2 + d, -h / 2 - d * 0.65);
    ctx.lineTo(w / 2 + d, -h / 2 - d * 0.65);
    ctx.lineTo(w / 2, -h / 2);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = "transparent";
    // Gold vertical ribbon
    ctx.fillStyle = ribbonColor;
    ctx.fillRect(-w * 0.12, -h / 2, w * 0.24, h);
    ctx.beginPath();
    ctx.moveTo(-w * 0.12, -h / 2);
    ctx.lineTo(-w * 0.12 + d, -h / 2 - d * 0.65);
    ctx.lineTo(w * 0.12 + d, -h / 2 - d * 0.65);
    ctx.lineTo(w * 0.12, -h / 2);
    ctx.closePath();
    ctx.fill();

    // Glossy 3D bow loops
    ctx.strokeStyle = ribbonColor;
    ctx.lineWidth = Math.max(1.8, size * 0.1);
    ctx.beginPath();
    ctx.ellipse(-w * 0.1 + d * 0.45, -h / 2 - d * 0.48, size * 0.18, size * 0.1, -0.5, 0, Math.PI * 2);
    ctx.ellipse(w * 0.22 + d * 0.45, -h / 2 - d * 0.48, size * 0.18, size * 0.1, 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  // 3D-Shaded Santa Claus on Sleigh carrying Gifts + Reindeer
  function drawSantaSleigh(s) {
    ctx.save();
    const bob = Math.sin(time * 2.4) * 7;
    const tilt = Math.cos(time * 2.4) * 0.04;
    ctx.translate(s.x, s.y + bob);
    const scale = vw < 640 ? 0.62 : 0.88;
    ctx.scale(scale, scale);
    ctx.rotate(tilt);

    // Subtle soft ambient drop shadow for 3D float depth
    ctx.save();
    ctx.shadowColor = "rgba(30, 50, 80, 0.18)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 12;

    // Golden Harness Reins
    ctx.strokeStyle = "#d9a648";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, -6);
    ctx.quadraticCurveTo(60, 8, 92, -6);
    ctx.moveTo(22, -2);
    ctx.quadraticCurveTo(75, 14, 134, -8);
    ctx.stroke();

    // Draw 2 bounding 3D reindeer
    [94, 138].forEach((rx, idx) => {
      const gallop = Math.sin(time * 7 + idx * 1.4) * 5;
      ctx.save();
      ctx.translate(rx, -4 + gallop * 0.5);

      // Reindeer body (warm shaded chestnut gradient)
      const bodyG = ctx.createRadialGradient(-2, -6, 2, 0, 0, 18);
      bodyG.addColorStop(0, "#b87a4a");
      bodyG.addColorStop(1, "#6b3e1e");
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 8.5, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.strokeStyle = "#5c3418";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, 6); ctx.lineTo(-16, 15 - gallop * 0.6);
      ctx.moveTo(10, 5); ctx.lineTo(17, 13 + gallop * 0.6);
      ctx.stroke();

      // Neck & Head
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(15, -9, 7, 5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(10, -8, 6, 9);

      // Antlers
      ctx.strokeStyle = "#d9c2a3";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, -13); ctx.lineTo(10, -24); ctx.moveTo(12, -19); ctx.lineTo(17, -22);
      ctx.moveTo(17, -13); ctx.lineTo(20, -22);
      ctx.stroke();

      // Glowing Rudolph red nose on lead reindeer
      if (idx === 1) {
        ctx.fillStyle = "#ff3b30";
        ctx.shadowColor = "rgba(255, 59, 48, 0.85)";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(22, -9, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Sleigh Golden Runners
    ctx.strokeStyle = "#e0aa3e";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-54, 18);
    ctx.lineTo(24, 18);
    ctx.quadraticCurveTo(38, 18, 36, 6);
    ctx.moveTo(-36, 10); ctx.lineTo(-36, 18);
    ctx.moveTo(6, 10); ctx.lineTo(6, 18);
    ctx.stroke();

    // Stacked 3D Gift Boxes in back of sleigh
    draw3DGift(-36, -6, 16, "#e63946", "#a8202c", "#ff6b76", "#ffd166", -0.18, 1);
    draw3DGift(-24, -14, 14, "#2a9d8f", "#1a6e64", "#52c4b6", "#ffd166", 0.12, 1);

    // Santa's 3D Red Sack overflowing with gifts
    const sackG = ctx.createRadialGradient(-26, -4, 3, -24, 0, 20);
    sackG.addColorStop(0, "#d93b3b");
    sackG.addColorStop(1, "#7d141b");
    ctx.fillStyle = sackG;
    ctx.beginPath();
    ctx.ellipse(-26, 1, 18, 13, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Santa Claus torso & coat
    const coatG = ctx.createRadialGradient(2, -12, 2, 0, -6, 16);
    coatG.addColorStop(0, "#ff4d4d");
    coatG.addColorStop(1, "#a31521");
    ctx.fillStyle = coatG;
    ctx.beginPath();
    ctx.ellipse(2, -6, 12, 13, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // White fur trim
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(4, -16, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Santa Head & Beard
    ctx.fillStyle = "#fbd1b7";
    ctx.beginPath();
    ctx.arc(6, -24, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(10, -20, 6.5, 0, Math.PI);
    ctx.fill();

    // Santa 3D Hat with pom-pom
    ctx.fillStyle = coatG;
    ctx.beginPath();
    ctx.moveTo(-2, -26);
    ctx.quadraticCurveTo(3, -44, -10, -37);
    ctx.lineTo(13, -27);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(6, -27, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.arc(-10, -37, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Sleigh Body (glossy crimson-burgundy 3D gradient)
    const sleighG = ctx.createLinearGradient(0, -10, 0, 14);
    sleighG.addColorStop(0, "#ff4b5c");
    sleighG.addColorStop(0.55, "#c1121f");
    sleighG.addColorStop(1, "#6b0812");
    ctx.fillStyle = sleighG;
    ctx.beginPath();
    ctx.moveTo(-50, 12);
    ctx.lineTo(-46, -8);
    ctx.quadraticCurveTo(-24, -4, -10, 4);
    ctx.lineTo(16, 2);
    ctx.quadraticCurveTo(30, -12, 34, 4);
    ctx.lineTo(24, 12);
    ctx.closePath();
    ctx.fill();

    // Gold trim along sleigh edge
    ctx.strokeStyle = "#f4c452";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-46, -8);
    ctx.quadraticCurveTo(-24, -4, -10, 4);
    ctx.lineTo(16, 2);
    ctx.quadraticCurveTo(30, -12, 34, 4);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  // 3D Petal (used for Onam, Tamil New Year, Republic/Independence, Navaratri)
  function draw3DPetal(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(Math.cos(p.tumble) * 0.55 + 0.45, 1);
    ctx.globalAlpha = p.alpha;
    ctx.shadowColor = "rgba(0,0,0,0.12)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    const g = ctx.createRadialGradient(-p.size * 0.25, -p.size * 0.25, 1, 0, 0, p.size);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.32, p.colorLight);
    g.addColorStop(1, p.colorDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.4, p.size * 0.7, p.size * 0.7, 0, p.size);
    ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.7, -p.size * 0.9, -p.size * 0.4, 0, -p.size);
    ctx.fill();
    ctx.restore();
  }

  // 3D Glowing Sky Lantern (Diwali / Navaratri / Ganesh)
  function draw3DLantern(l) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(Math.sin(time * 1.4 + l.seed) * 0.08);
    ctx.globalAlpha = l.alpha;

    const w = l.size;
    const h = l.size * 1.25;

    const halo = ctx.createRadialGradient(0, 0, w * 0.2, 0, 0, w * 1.8);
    halo.addColorStop(0, "rgba(255, 190, 82, 0.36)");
    halo.addColorStop(1, "rgba(255, 140, 40, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, w * 1.8, 0, Math.PI * 2);
    ctx.fill();

    const bodyG = ctx.createRadialGradient(0, h * 0.15, w * 0.1, 0, 0, h * 0.8);
    bodyG.addColorStop(0, "#fff8d6");
    bodyG.addColorStop(0.5, l.color);
    bodyG.addColorStop(1, l.colorDark);
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.48);
    ctx.quadraticCurveTo(0, -h * 0.58, w * 0.42, -h * 0.48);
    ctx.lineTo(w * 0.34, h * 0.48);
    ctx.quadraticCurveTo(0, h * 0.55, -w * 0.34, h * 0.48);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffe58f";
    ctx.beginPath();
    ctx.arc(0, h * 0.3, w * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3D Kite (Pongal / Makar Sankranti)
  function draw3DKite(k) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.rot + Math.sin(time * 2 + k.seed) * 0.12);
    ctx.globalAlpha = 0.88;
    const s = k.size;

    // Flowing tail ribbon
    ctx.strokeStyle = k.colorDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.quadraticCurveTo(Math.sin(time * 4 + k.seed) * 16, s + 22, -Math.cos(time * 3 + k.seed) * 14, s + 44);
    ctx.stroke();

    // Left lit facet
    ctx.fillStyle = k.colorLight;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(-s * 0.8, 0); ctx.lineTo(0, s); ctx.closePath(); ctx.fill();
    // Right shaded facet
    ctx.fillStyle = k.colorDark;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, 0); ctx.lineTo(0, s); ctx.closePath(); ctx.fill();

    // Cross frame
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(0, s);
    ctx.moveTo(-s * 0.8, 0); ctx.lineTo(s * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }

  // 3D Shaded Holi Powder Sphere
  function draw3DGulal(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = p.alpha;
    const g = ctx.createRadialGradient(-p.size * 0.3, -p.size * 0.3, p.size * 0.1, 0, 0, p.size);
    g.addColorStop(0, "rgba(255,255,255,0.92)");
    g.addColorStop(0.35, p.colorLight);
    g.addColorStop(1, p.colorDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function spawnFirework() {
    const cx = rand(vw * 0.12, vw * 0.88);
    const cy = rand(vh * 0.1, vh * 0.38);
    const palettes = [
      ["#ffb703", "#fb8500"],
      ["#ff4d6d", "#ffb3c1"],
      ["#4cc9f0", "#7209b7"],
      ["#ffd166", "#06d6a0"],
    ];
    const [c1, c2] = palettes[Math.floor(Math.random() * palettes.length)];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rand(-0.1, 0.1);
      const spd = rand(1.4, 3.6);
      sparkles.push({
        x: cx, y: cy,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        size: rand(2.2, 4.2),
        color: i % 2 === 0 ? c1 : c2,
        alpha: 0.95,
        decay: rand(0.014, 0.022),
      });
    }
  }

  function seedScene(mode) {
    particles = [];
    specialObjs = [];
    sparkles = [];
    santa = null;

    if (mode === "off" || reducedMotion) return;

    if (mode === "christmas") {
      const count = vw < 640 ? 34 : 62;
      for (let i = 0; i < count; i++) {
        const depth = Math.random();
        particles.push({
          x: rand(0, vw),
          y: rand(-vh, vh),
          size: depth < 0.45 ? rand(3.5, 6.5) : rand(5.5, 11.5),
          depth,
          vy: 0.45 + depth * 1.15,
          drift: rand(0.4, 1.1),
          seed: rand(0, Math.PI * 2),
          rot: rand(0, Math.PI * 2),
          vrot: rand(-0.015, 0.015),
          tumble: rand(0, Math.PI * 2),
          vtumble: rand(0.012, 0.032),
          alpha: 0.35 + depth * 0.48,
        });
      }
      // Santa sleigh cruising gracefully across upper sky
      santa = { x: vw * 0.12, y: Math.max(108, vh * 0.17), vx: vw < 640 ? 0.9 : 1.35 };
      // 4 subtle tumbling 3D gift boxes floating near left/right margins
      const giftColors = [
        ["#e63946", "#9d1d29", "#ff6b78", "#ffd166"],
        ["#2a9d8f", "#18665d", "#52c4b6", "#ffd166"],
        ["#457b9d", "#264e69", "#74a8c9", "#f4c452"],
        ["#d97706", "#92400e", "#fbbf24", "#ffffff"],
      ];
      for (let i = 0; i < 4; i++) {
        const edgeX = i % 2 === 0 ? rand(24, vw * 0.18) : rand(vw * 0.82, vw - 36);
        specialObjs.push({
          type: "gift",
          x: edgeX,
          y: rand(-vh * 0.5, vh),
          size: rand(14, 22),
          vy: rand(0.35, 0.65),
          rot: rand(-0.3, 0.3),
          vrot: rand(-0.008, 0.008),
          colors: giftColors[i % giftColors.length],
          alpha: 0.78,
        });
      }
    } else if (mode === "pongal") {
      const kites = [
        ["#ffbe0b", "#d97706"],
        ["#fb5607", "#b91c1c"],
        ["#3a86ff", "#1d4ed8"],
      ];
      for (let i = 0; i < 3; i++) {
        specialObjs.push({
          type: "kite",
          x: rand(vw * 0.08, vw * 0.92),
          y: rand(vh * 0.12, vh * 0.42),
          size: rand(18, 28),
          vx: rand(0.3, 0.65),
          rot: rand(-0.35, -0.1),
          seed: rand(0, 6),
          colorLight: kites[i][0],
          colorDark: kites[i][1],
        });
      }
      for (let i = 0; i < 28; i++) {
        particles.push({
          kind: "petal", x: rand(0, vw), y: rand(-vh, vh), size: rand(5, 9),
          vy: rand(0.6, 1.3), seed: rand(0, 6), rot: rand(0, 6), vrot: rand(-0.02, 0.02),
          tumble: rand(0, 6), vtumble: rand(0.02, 0.04), alpha: 0.65,
          colorLight: "#ffe169", colorDark: "#d97706",
        });
      }
    } else if (mode === "republic" || mode === "independence") {
      const cols = [
        ["#ffab52", "#ff7700"],
        ["#ffffff", "#d4d8df"],
        ["#38c958", "#0d7a26"],
      ];
      for (let i = 0; i < 36; i++) {
        const [cl, cd] = cols[i % 3];
        particles.push({
          kind: "petal", x: rand(0, vw), y: rand(-vh, vh), size: rand(6, 11),
          vy: rand(0.6, 1.3), seed: rand(0, 6), rot: rand(0, 6), vrot: rand(-0.02, 0.02),
          tumble: rand(0, 6), vtumble: rand(0.02, 0.04), alpha: 0.72,
          colorLight: cl, colorDark: cd,
        });
      }
    } else if (mode === "holi") {
      const cols = [
        ["#ff6b9e", "#d61a6c"],
        ["#52e3ff", "#0088cc"],
        ["#ffe45e", "#f59e0b"],
        ["#b388ff", "#6d28d9"],
        ["#ff9b54", "#ea580c"],
      ];
      for (let i = 0; i < 28; i++) {
        const [cl, cd] = cols[i % cols.length];
        particles.push({
          kind: "gulal", x: rand(0, vw), y: rand(-vh, vh), size: rand(7, 17),
          vy: rand(0.35, 0.9), seed: rand(0, 6), alpha: rand(0.36, 0.62),
          colorLight: cl, colorDark: cd,
        });
      }
    } else if (mode === "puthandu" || mode === "onam" || mode === "navaratri") {
      const palette =
        mode === "puthandu"
          ? [["#fff176", "#f59e0b"], ["#ffd54f", "#d97706"]]
          : mode === "onam"
          ? [["#ffbe0b", "#d97706"], ["#ff6b8a", "#c1121f"], ["#ffffff", "#e5e7eb"]]
          : [["#ff9f1c", "#c85500"], ["#ffd166", "#d97706"]];
      for (let i = 0; i < 34; i++) {
        const [cl, cd] = palette[i % palette.length];
        particles.push({
          kind: "petal", x: rand(0, vw), y: rand(-vh, vh), size: rand(6, 11),
          vy: rand(0.55, 1.15), seed: rand(0, 6), rot: rand(0, 6), vrot: rand(-0.02, 0.02),
          tumble: rand(0, 6), vtumble: rand(0.02, 0.04), alpha: 0.72,
          colorLight: cl, colorDark: cd,
        });
      }
      if (mode === "navaratri") {
        for (let i = 0; i < 5; i++) {
          specialObjs.push({
            type: "lantern", x: rand(36, vw - 36), y: rand(vh * 0.2, vh),
            size: rand(16, 24), vy: rand(-0.45, -0.25), seed: rand(0, 6),
            color: "#ff9f1c", colorDark: "#b45309", alpha: 0.85,
          });
        }
      }
    } else if (mode === "ganesh" || mode === "diwali") {
      const lCount = mode === "diwali" ? 9 : 6;
      for (let i = 0; i < lCount; i++) {
        specialObjs.push({
          type: "lantern",
          x: rand(32, vw - 32),
          y: rand(vh * 0.1, vh + 100),
          size: rand(15, 25),
          vy: rand(-0.65, -0.32),
          seed: rand(0, 6),
          color: i % 2 === 0 ? "#ffb703" : "#ff7b00",
          colorDark: "#a33300",
          alpha: 0.88,
        });
      }
      for (let i = 0; i < 20; i++) {
        particles.push({
          kind: "petal", x: rand(0, vw), y: rand(-vh, vh), size: rand(5, 9),
          vy: rand(0.45, 1.0), seed: rand(0, 6), rot: rand(0, 6), vrot: rand(-0.02, 0.02),
          tumble: rand(0, 6), vtumble: rand(0.02, 0.04), alpha: 0.65,
          colorLight: mode === "diwali" ? "#ffd166" : "#ff9fb2",
          colorDark: mode === "diwali" ? "#d97706" : "#be123c",
        });
      }
    }
  }

  function tick() {
    ctx.clearRect(0, 0, vw, vh);
    if (activeFestival === "off" || reducedMotion) {
      rafId = null;
      return;
    }

    time += 0.016;

    // 1. Ambient particles (Snow / Petals / Gulal)
    for (const p of particles) {
      p.y += p.vy;
      p.x += Math.sin(time * 0.9 + p.seed) * (p.drift || 0.45);
      if (p.rot !== undefined) p.rot += p.vrot;
      if (p.tumble !== undefined) p.tumble += p.vtumble;
      if (p.y > vh + 24) {
        p.y = -24;
        p.x = rand(0, vw);
      }
      if (p.x < -30) p.x = vw + 24;
      if (p.x > vw + 30) p.x = -24;

      if (activeFestival === "christmas") draw3DSnowflake(p);
      else if (p.kind === "petal") draw3DPetal(p);
      else if (p.kind === "gulal") draw3DGulal(p);
    }

    // 2. Special 3D Objects (Gifts / Kites / Lanterns)
    for (const obj of specialObjs) {
      if (obj.type === "gift") {
        obj.y += obj.vy;
        obj.rot += obj.vrot;
        if (obj.y > vh + 36) { obj.y = -36; }
        draw3DGift(obj.x, obj.y, obj.size, obj.colors[0], obj.colors[1], obj.colors[2], obj.colors[3], obj.rot, obj.alpha);
      } else if (obj.type === "kite") {
        obj.x += obj.vx;
        obj.y += Math.sin(time + obj.seed) * 0.35;
        if (obj.x > vw + 60) { obj.x = -60; obj.y = rand(vh * 0.12, vh * 0.42); }
        draw3DKite(obj);
      } else if (obj.type === "lantern") {
        obj.y += obj.vy;
        obj.x += Math.sin(time * 0.7 + obj.seed) * 0.35;
        if (obj.y < -50) { obj.y = vh + 40; obj.x = rand(32, vw - 32); }
        draw3DLantern(obj);
      }
    }

    // 3. Santa Sleigh + Golden Sparkle Trail (Christmas & New Year)
    if (santa && activeFestival === "christmas") {
      santa.x += santa.vx;
      if (santa.x > vw + 220) {
        santa.x = -220;
        santa.y = Math.max(106, rand(vh * 0.14, vh * 0.25));
      }
      if (Math.random() < 0.48) {
        sparkles.push({
          x: santa.x - 42 + rand(-10, 10),
          y: santa.y + Math.sin(time * 2.4) * 7 + rand(-8, 12),
          vx: rand(-0.6, -0.15),
          vy: rand(0.15, 0.7),
          size: rand(1.8, 4.2),
          color: Math.random() < 0.55 ? "#f5b301" : "#7cb8f0",
          alpha: 0.9,
          decay: rand(0.015, 0.025),
        });
      }
      drawSantaSleigh(santa);
    }

    // 4. Diwali Fireworks Spawner
    if (activeFestival === "diwali" && Math.random() < 0.025) {
      spawnFirework();
    }

    // 5. Render Sparkles / Firework trails
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.alpha -= sp.decay;
      if (sp.alpha <= 0.02) { sparkles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(tick);
  }

  // Corner decoration images from assets/festivals
  const CORNERS = { christmas: ["xmas", "tl", "tr"], pongal: ["pongal", "tl", "tr", "bl", "br"], republic: ["republic", "tl", "tr", "bl", "br"], holi: ["holi-exact", "tl", "tr", "bl", "br"] };
  function showCorners(id) {
    document.querySelectorAll(".sv-corner").forEach((el) => el.remove());
    const [name, ...spots] = CORNERS[id] || [];
    spots.forEach((spot) => {
      const img = document.createElement("img");
      img.className = "sv-corner";
      img.alt = "";
      img.src = `assets/festivals/${name}-${spot}.png`;
      img.style.cssText = "position:fixed;z-index:5;pointer-events:none;width:clamp(90px,14vw,260px);height:auto;" +
        (spot[0] === "t" ? "top:60px;" : "bottom:0;") + (spot[1] === "l" ? "left:0;" : "right:0;");
      document.body.appendChild(img);
    });
  }

  function startFestival(mode) {
    activeFestival = mode === "auto" ? detectIndianFestival() : mode;
    showCorners(activeFestival);
    seedScene(activeFestival);
    // Christmas: keep only snow and corner images (no old sleigh or gift boxes)
    if (activeFestival === "christmas") { santa = null; specialObjs = []; }
    ctx.clearRect(0, 0, vw, vh);
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (activeFestival !== "off" && !reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // Expose live preview hook for admin page
  window.svSetFestivalPreview = (mode) => startFestival(mode || "auto");

  // Load admin-configured festival mode (defaults to "auto" Indian Calendar)
  async function loadFestivalConfig() {
    let mode = "auto";
    try {
      const res = await fetch("/api/festival", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.mode === "string") mode = data.mode;
      }
    } catch {}
    startFestival(mode);
  }

  loadFestivalConfig();
})();
