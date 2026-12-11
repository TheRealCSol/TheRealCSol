#!/usr/bin/env node
/**
 * Live GitHub Commit SVG Generator
 * Zero dependencies. Uses native Node.js 20+ fetch + GitHub GraphQL API.
 * Outputs 4 dark-mode animated SVGs into ./assets/
 *   - tsukiyo.svg   (Moonlit Rain & Ripples)
 *   - astrolabe.svg (Commit Star Chart)
 *   - starfall.svg  (Subtle Gacha Sky)
 *   - ridgeline.svg (Quiet Topography)
 */

import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "TheRealCSol";
const TOKEN = process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.cwd(), "assets");
const W = 840;
const H = 200;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getMoonPhase(date = new Date()) {
  const synodicMonth = 29.53058867;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - knownNewMoon) / 86400000;
  const phase = ((diffDays % synodicMonth) + synodicMonth) % synodicMonth;
  const ratio = phase / synodicMonth; // 0..1
  let name = "New Moon";
  if (ratio < 0.03 || ratio > 0.97) name = "New Moon";
  else if (ratio < 0.22) name = "Waxing Crescent";
  else if (ratio < 0.28) name = "First Quarter";
  else if (ratio < 0.47) name = "Waxing Gibbous";
  else if (ratio < 0.53) name = "Full Moon";
  else if (ratio < 0.72) name = "Waning Gibbous";
  else if (ratio < 0.78) name = "Last Quarter";
  else name = "Waning Crescent";
  return { ratio, name };
}

async function fetchContributions(username, token) {
  if (!token) {
    console.warn("No GITHUB_TOKEN found — using deterministic fallback data.");
    return generateFallbackData();
  }

  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "csol-live-visuals",
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) {
    throw new Error(`Could not read contributionCalendar for ${username}`);
  }

  const weeks = cal.weeks.map((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
    }))
  );

  return {
    total: cal.totalContributions,
    weeks,
  };
}

function generateFallbackData() {
  const rand = seededRandom(402026);
  const weeks = [];
  let total = 0;
  const now = new Date();
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const r = rand();
      const count = r > 0.62 ? Math.floor(Math.pow(rand(), 2) * 14) + 1 : 0;
      total += count;
      const dt = new Date(now.getTime() - ((51 - w) * 7 + (6 - d)) * 86400000);
      days.push({ date: dt.toISOString().slice(0, 10), count });
    }
    weeks.push(days);
  }
  return { total, weeks };
}

function computeStats(data) {
  const flat = data.weeks.flat();
  let maxDay = 1;
  let currentStreak = 0;
  let longestStreak = 0;
  let running = 0;

  for (const day of flat) {
    if (day.count > maxDay) maxDay = day.count;
    if (day.count > 0) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  for (let i = flat.length - 1; i >= 0; i--) {
    if (flat[i].count > 0) currentStreak++;
    else if (i < flat.length - 1) break;
  }

  return { flat, maxDay, currentStreak, longestStreak };
}

/* ------------------------------------------------------------------
 * 1. TSUKIYO — Moonlit Rain & Ripples
 * ------------------------------------------------------------------ */
function renderTsukiyo(data, stats) {
  const moon = getMoonPhase();
  const rand = seededRandom(101);
  const horizonY = 122;

  // Moon shadow offset based on lunar phase ratio
  const cx = 748;
  const cy = 54;
  const r = 20;
  const phaseShift = Math.cos(moon.ratio * Math.PI * 2) * r * 1.5;

  // Subtle ambient stars
  let stars = "";
  for (let i = 0; i < 34; i++) {
    const sx = (rand() * (W - 40) + 20).toFixed(1);
    const sy = (rand() * (horizonY - 24) + 12).toFixed(1);
    const sr = (rand() * 1.1 + 0.4).toFixed(2);
    const op = (rand() * 0.45 + 0.15).toFixed(2);
    stars += `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#c9d1d9" opacity="${op}"/>`;
  }

  // Soft rain streaks driven by recent activity density
  let rain = "";
  const activeDays = stats.flat.filter((d) => d.count > 0);
  const dropCount = Math.min(28, Math.max(12, Math.floor(activeDays.length / 8)));
  for (let i = 0; i < dropCount; i++) {
    const rx = (30 + rand() * (W - 60)).toFixed(1);
    const len = (10 + rand() * 14).toFixed(1);
    const dur = (1.6 + rand() * 1.6).toFixed(2);
    const delay = (-rand() * 3).toFixed(2);
    rain += `<line x1="${rx}" y1="-15" x2="${(Number(rx) - 3).toFixed(1)}" y2="${(
      Number(len) - 15
    ).toFixed(1)}" stroke="#79c0ff" stroke-width="0.9" stroke-opacity="0.28" class="rain" style="animation-duration:${dur}s;animation-delay:${delay}s;"/>`;
  }

  // Water ripples mapped to weekly commit peaks
  let ripples = "";
  data.weeks.forEach((week, wi) => {
    const weekSum = week.reduce((acc, d) => acc + d.count, 0);
    if (weekSum === 0) return;
    const x = (36 + (wi / Math.max(1, data.weeks.length - 1)) * (W - 72)).toFixed(1);
    const y = (horizonY + 14 + rand() * (H - horizonY - 26)).toFixed(1);
    const intensity = Math.min(1, weekSum / (stats.maxDay * 2.5));
    const maxRx = (10 + intensity * 24).toFixed(1);
    const maxRy = (2.2 + intensity * 5.2).toFixed(1);
    const dur = (3.4 + (1 - intensity) * 2.6).toFixed(2);
    const delay = (-(wi % 9) * 0.55).toFixed(2);
    const stroke = intensity > 0.6 ? "#a5d6ff" : "#58a6ff";

    ripples += `
      <ellipse cx="${x}" cy="${y}" rx="2" ry="0.6" fill="none" stroke="${stroke}" stroke-width="0.9">
        <animate attributeName="rx" values="2;${maxRx}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
        <animate attributeName="ry" values="0.6;${maxRy}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.65;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
      </ellipse>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Tsukiyo live commit visual">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0b1017"/>
      <stop offset="100%" stop-color="#111822"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0e1621"/>
      <stop offset="100%" stop-color="#090d13"/>
    </linearGradient>
    <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#d2e6ff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#79c0ff" stop-opacity="0"/>
    </radialGradient>
    <mask id="moonMask">
      <rect width="${W}" height="${H}" fill="white"/>
      <circle cx="${(cx + phaseShift).toFixed(1)}" cy="${(cy - 2).toFixed(1)}" r="${r}" fill="black"/>
    </mask>
    <clipPath id="skyClip">
      <rect x="0" y="0" width="${W}" height="${horizonY}"/>
    </clipPath>
    <style>
      .rain { animation: fall linear infinite; }
      @keyframes fall {
        0% { transform: translate(0, 0); opacity: 0; }
        15% { opacity: 0.5; }
        85% { opacity: 0.45; }
        100% { transform: translate(-18px, ${horizonY + 12}px); opacity: 0; }
      }
      .meta { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", monospace; fill: #8b949e; font-size: 10px; letter-spacing: 0.08em; }
    </style>
  </defs>

  <rect width="${W}" height="${H}" rx="10" fill="#0d1117"/>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="url(#sky)" stroke="#21262d"/>
  <rect x="1" y="${horizonY}" width="${W - 2}" height="${H - horizonY - 1}" rx="9" fill="url(#water)"/>
  <line x1="1" y1="${horizonY}" x2="${W - 1}" y2="${horizonY}" stroke="#30363d" stroke-opacity="0.65"/>

  <g clip-path="url(#skyClip)">
    ${stars}
    <circle cx="${cx}" cy="${cy}" r="56" fill="url(#moonGlow)"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#e6edf3" mask="url(#moonMask)" opacity="0.92"/>
    ${rain}
  </g>

  <!-- Subtle moon reflection on water -->
  <ellipse cx="${cx}" cy="${horizonY + 26}" rx="28" ry="4" fill="#a5d6ff" opacity="0.08"/>
  <ellipse cx="${cx}" cy="${horizonY + 42}" rx="18" ry="2.5" fill="#a5d6ff" opacity="0.05"/>

  ${ripples}

  <text x="20" y="24" class="meta">月夜の記録 · TSUKIYO</text>
  <text x="20" y="${H - 14}" class="meta">${data.total} COMMITS · ${moon.name.toUpperCase()}</text>
  <text x="${W - 20}" y="${H - 14}" text-anchor="end" class="meta">@${USERNAME}</text>
</svg>`;
}

/* ------------------------------------------------------------------
 * 2. ASTROLABE — Commit Star Chart
 * ------------------------------------------------------------------ */
function renderAstrolabe(data, stats) {
  const padX = 36;
  const padY = 34;
  const usableW = W - padX * 2;
  const usableH = H - padY * 2 - 10;

  let lines = "";
  let stars = "";
  let prev = null;

  data.weeks.forEach((week, wi) => {
    week.forEach((day, di) => {
      if (day.count === 0) {
        prev = null;
        return;
      }
      const x = padX + (wi / Math.max(1, data.weeks.length - 1)) * usableW;
      const y = padY + (di / 6) * usableH + ((wi % 3) - 1) * 3.5;
      const norm = Math.min(1, day.count / stats.maxDay);
      const r = (1.1 + norm * 2.6).toFixed(2);
      const op = (0.35 + norm * 0.65).toFixed(2);
      const dur = (2.6 + ((wi + di) % 5) * 0.7).toFixed(1);

      if (prev && Math.hypot(x - prev.x, y - prev.y) < 42) {
        lines += `<line x1="${prev.x.toFixed(1)}" y1="${prev.y.toFixed(1)}" x2="${x.toFixed(
          1
        )}" y2="${y.toFixed(1)}" stroke="#79c0ff" stroke-opacity="0.22" stroke-width="0.75"/>`;
      }

      stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${
        norm > 0.65 ? "#e6edf3" : "#9ecbff"
      }" opacity="${op}">
        <animate attributeName="opacity" values="${op};${Math.max(0.15, Number(op) - 0.35).toFixed(
        2
      )};${op}" dur="${dur}s" repeatCount="indefinite"/>
      </circle>`;

      prev = { x, y };
    });
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Astrolabe commit star chart">
  <defs>
    <style>
      .meta { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", monospace; fill: #8b949e; font-size: 10px; letter-spacing: 0.08em; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="#0d1117" stroke="#21262d"/>
  <!-- Faint astrolabe arcs -->
  <circle cx="${W / 2}" cy="${H / 2}" r="76" fill="none" stroke="#21262d" stroke-dasharray="3 5"/>
  <circle cx="${W / 2}" cy="${H / 2}" r="145" fill="none" stroke="#161b22"/>
  <line x1="24" y1="${H / 2}" x2="${W - 24}" y2="${H / 2}" stroke="#161b22"/>
  ${lines}
  ${stars}
  <text x="20" y="22" class="meta">ASTROLABE · 52-WEEK CONSTELLATION</text>
  <text x="20" y="${H - 12}" class="meta">${data.total} STARS · MAX STREAK ${stats.longestStreak}D</text>
  <text x="${W - 20}" y="${H - 12}" text-anchor="end" class="meta">@${USERNAME}</text>
</svg>`;
}

/* ------------------------------------------------------------------
 * 3. STARFALL — Subtle Gacha Sky
 * ------------------------------------------------------------------ */
function renderStarfall(data, stats) {
  const rand = seededRandom(777);
  let bgStars = "";
  for (let i = 0; i < 48; i++) {
    const sx = (rand() * (W - 24) + 12).toFixed(1);
    const sy = (rand() * (H - 36) + 12).toFixed(1);
    const sr = (rand() * 1.1 + 0.35).toFixed(2);
    bgStars += `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#c9d1d9" opacity="${(
      rand() * 0.4 +
      0.12
    ).toFixed(2)}"/>`;
  }

  // Pick up to 18 notable recent commit days as shooting stars
  const recent = stats.flat.slice(-120).filter((d) => d.count > 0);
  const picks = recent.slice(-18);
  let meteors = "";

  picks.forEach((day, idx) => {
    const ratio = day.count / stats.maxDay;
    let color = "#79c0ff"; // 3-star slate blue
    if (ratio >= 0.78) color = "#e3b341"; // rare 5-star warm gold
    else if (ratio >= 0.42) color = "#bc8cff"; // 4-star muted violet

    const startX = (120 + (idx / Math.max(1, picks.length)) * (W - 140) + rand() * 40).toFixed(1);
    const startY = (16 + rand() * 68).toFixed(1);
    const len = (42 + ratio * 56).toFixed(1);
    const dur = (2.8 + rand() * 2.8).toFixed(2);
    const delay = (-(idx * 0.45)).toFixed(2);

    meteors += `
      <g class="meteor" style="animation-duration:${dur}s;animation-delay:${delay}s;">
        <line x1="${startX}" y1="${startY}" x2="${(Number(startX) + Number(len)).toFixed(1)}" y2="${(
      Number(startY) -
      Number(len) * 0.42
    ).toFixed(1)}" stroke="${color}" stroke-width="${ratio >= 0.78 ? "1.9" : "1.2"}" stroke-linecap="round" opacity="0.85"/>
        <circle cx="${startX}" cy="${startY}" r="${ratio >= 0.78 ? "2.4" : "1.5"}" fill="#ffffff"/>
      </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Starfall gacha sky commit visual">
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#090d14"/>
      <stop offset="100%" stop-color="#111824"/>
    </linearGradient>
    <style>
      .meteor { animation: streak ease-in infinite; }
      @keyframes streak {
        0% { transform: translate(90px, -38px); opacity: 0; }
        12% { opacity: 0.95; }
        65% { opacity: 0.85; }
        100% { transform: translate(-170px, 72px); opacity: 0; }
      }
      .meta { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", monospace; fill: #8b949e; font-size: 10px; letter-spacing: 0.08em; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="url(#night)" stroke="#21262d"/>
  ${bgStars}
  ${meteors}
  <path d="M 1 174 Q 210 156 420 172 T 839 166 L 839 199 L 1 199 Z" fill="#0d1117" opacity="0.9"/>
  <text x="20" y="22" class="meta">STARFALL · RECENT COMMIT WISHES</text>
  <text x="20" y="${H - 12}" class="meta">${data.total} TOTAL · RATE-UP IS A LIE</text>
  <text x="${W - 20}" y="${H - 12}" text-anchor="end" class="meta">@${USERNAME}</text>
</svg>`;
}

/* ------------------------------------------------------------------
 * 4. RIDGELINE — Quiet Topography
 * ------------------------------------------------------------------ */
function renderRidgeline(data) {
  const layers = 5;
  const weeks = data.weeks;
  const maxWeek = Math.max(
    1,
    ...weeks.map((w) => w.reduce((s, d) => s + d.count, 0))
  );

  let paths = "";
  for (let l = 0; l < layers; l++) {
    const baseY = 64 + l * 24;
    const amp = 26 + l * 4;
    const pts = weeks.map((w, wi) => {
      const sum = w.reduce((s, d) => s + d.count, 0);
      const shifted = weeks[(wi + l * 3) % weeks.length].reduce((s, d) => s + d.count, 0);
      const val = (sum * 0.7 + shifted * 0.3) / maxWeek;
      const x = 18 + (wi / Math.max(1, weeks.length - 1)) * (W - 36);
      const y = baseY - val * amp;
      return [x, y];
    });

    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const mx = ((prev[0] + curr[0]) / 2).toFixed(1);
      d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${((prev[1] + curr[1]) / 2).toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;

    const fillPath = `${d} L ${W - 18} ${H - 18} L 18 ${H - 18} Z`;
    const strokeOpacity = (0.28 + l * 0.14).toFixed(2);
    const strokeColor = l === layers - 1 ? "#79c0ff" : "#8b949e";

    paths += `
      <path d="${fillPath}" fill="#0d1117" opacity="0.82"/>
      <path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${
      l === layers - 1 ? "1.35" : "0.95"
    }" stroke-opacity="${strokeOpacity}"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Ridgeline commit topography">
  <defs>
    <style>
      .meta { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", monospace; fill: #8b949e; font-size: 10px; letter-spacing: 0.08em; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="#0d1117" stroke="#21262d"/>
  ${paths}
  <text x="20" y="22" class="meta">RIDGELINE · COMMIT TOPOGRAPHY</text>
  <text x="20" y="${H - 12}" class="meta">${data.total} COMMITS · 52 WEEKS</text>
  <text x="${W - 20}" y="${H - 12}" text-anchor="end" class="meta">@${USERNAME}</text>
</svg>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const data = await fetchContributions(USERNAME, TOKEN);
  const stats = computeStats(data);

  const outputs = {
    "tsukiyo.svg": renderTsukiyo(data, stats),
    "astrolabe.svg": renderAstrolabe(data, stats),
    "starfall.svg": renderStarfall(data, stats),
    "ridgeline.svg": renderRidgeline(data),
  };

  for (const [filename, svg] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(OUT_DIR, filename), svg.trim() + "\n", "utf8");
    console.log(`Generated assets/${filename}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
