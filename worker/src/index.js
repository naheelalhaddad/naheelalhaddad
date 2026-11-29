const PROFILE_RAW_URL =
  "https://raw.githubusercontent.com/naheelalhaddad/naheelalhaddad/main/profile.json";

const THEMES = {
  dark: {
    bg: "#131829",
    card2: "#1B2238",
    wall: "#182036",
    desk: "#242D4A",
    deskTop: "#313D63",
    border: "#2B3657",
    text: "#EEF2FF",
    muted: "#94A3C8",
    blue: "#7AA2F7",
    lavender: "#BB9AF7",
    rose: "#F7768E",
    mint: "#73DACA",
    pillBg: "#1A2238",
    windowFrame: "#354269",
  },
  light: {
    bg: "#F5F8FF",
    card2: "#EAF0FC",
    wall: "#E3ECFA",
    desk: "#C7D4EC",
    deskTop: "#B2C3E3",
    border: "#CCD8EE",
    text: "#1A2238",
    muted: "#546282",
    blue: "#3B66D1",
    lavender: "#7C52D8",
    rose: "#D6456B",
    mint: "#0D9488",
    pillBg: "#E6EEFC",
    windowFrame: "#7C8FB8",
  },
};

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.slice(0, Math.max(maxChars - 1, 1)).replace(/[.,:; ]+$/, "") + "…";
  }
  return lines;
}

function stripPrefix(text, prefixes) {
  const lower = String(text ?? "").toLowerCase();
  for (const p of prefixes) {
    if (lower.startsWith(p)) return text.slice(p.length).trim();
  }
  return text ?? "";
}

function weatherMeta(code) {
  if (code === 0) return { label: "Clear sky", rainy: false };
  if (code <= 3) return { label: "Partly cloudy", rainy: false };
  if (code === 45 || code === 48) return { label: "Misty", rainy: false };
  if (code >= 51 && code <= 67) return { label: "Rainy", rainy: true };
  if (code >= 71 && code <= 77) return { label: "Snowy", rainy: false };
  if (code >= 80 && code <= 82) return { label: "Showers", rainy: true };
  if (code >= 95) return { label: "Stormy", rainy: true };
  return { label: "Mild", rainy: false };
}

function coffeeByHour(hour) {
  if (hour >= 6 && hour < 11) return "Morning espresso";
  if (hour >= 11 && hour < 16) return "Afternoon iced coffee";
  if (hour >= 16 && hour < 22) return "Evening study brew";
  return "Late-night recharge";
}

function skyConfig(hour) {
  if (hour >= 6 && hour < 9) {
    return { top: "#3A3168", bottom: "#F4978E", mode: "sunrise" };
  }
  if (hour >= 9 && hour < 17) {
    return { top: "#4A8FE7", bottom: "#A9D6FF", mode: "day" };
  }
  if (hour >= 17 && hour < 20) {
    return { top: "#2E2154", bottom: "#E87A90", mode: "sunset" };
  }
  return { top: "#0A0F24", bottom: "#1E254D", mode: "night" };
}

function svgResponse(svg) {
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}

async function fetchProfile() {
  try {
    const res = await fetch(PROFILE_RAW_URL, {
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (res.ok) return await res.json();
  } catch {
    // fallback handled by callers
  }
  return {};
}

async function handleHero(url, env, ctx, t) {
  const [profile, weatherRes] = await Promise.all([
    fetchProfile(),
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=31.9539&longitude=35.9106&current=temperature_2m,weather_code&timezone=Asia%2FAmman",
      { cf: { cacheTtl: 600, cacheEverything: true } }
    ).catch(() => null),
  ]);

  const now = new Date();
  const timeStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Amman",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(now);

  const hour24 =
    parseInt(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Amman",
        hour: "2-digit",
        hour12: false,
      }).format(now),
      10
    ) % 24;

  let tempLabel = "Amman · UTC+3";
  let isRainy = false;
  if (weatherRes && weatherRes.ok) {
    try {
      const w = await weatherRes.json();
      const temp = Math.round(w.current.temperature_2m);
      const meta = weatherMeta(w.current.weather_code);
      tempLabel = `${temp}°C · ${meta.label}`;
      isRainy = meta.rainy;
    } catch {
      // keep default
    }
  }

  let viewsStr = "1";
  if (env.PROFILE_KV) {
    try {
      const raw = await env.PROFILE_KV.get("profile_views");
      const current = parseInt(raw || "0", 10);
      const next = Number.isNaN(current) ? 1 : current + 1;
      if (url.searchParams.get("preview") !== "1") {
        ctx.waitUntil(env.PROFILE_KV.put("profile_views", String(next)));
      }
      viewsStr = next.toLocaleString("en-US");
    } catch {
      viewsStr = "Live";
    }
  }

  const ident = profile.identity || {};
  const name = esc(ident.name || "Naheel Al-Haddad");
  const role = esc(ident.role || "Data Science & AI · UI/UX & Calligraphy");
  const bioLines = wrapLines(
    ident.bio || "Building practical web tools, data-driven systems, and thoughtful interfaces.",
    56,
    2
  );
  const coffee = coffeeByHour(hour24);
  const sky = skyConfig(hour24);

  let skyObjects = "";
  if (sky.mode === "night") {
    skyObjects = `
      <rect x="720" y="54" width="12" height="12" fill="#FFF3B0"/>
      <rect x="726" y="54" width="8" height="8" fill="${sky.top}"/>
      <rect x="582" y="58" width="4" height="4" fill="#EEF2FF" class="twinkle1"/>
      <rect x="614" y="76" width="3" height="3" fill="#BB9AF7" class="twinkle2"/>
      <rect x="646" y="54" width="4" height="4" fill="#73DACA" class="twinkle3"/>
      <rect x="678" y="80" width="3" height="3" fill="#EEF2FF" class="twinkle1"/>
      <rect x="698" y="60" width="3" height="3" fill="#F7768E" class="twinkle2"/>
      <rect x="600" y="102" width="3" height="3" fill="#EEF2FF" class="twinkle3"/>`;
  } else if (sky.mode === "day") {
    skyObjects = `
      <g class="cloud1">
        <rect x="580" y="62" width="26" height="8" fill="#FFFFFF" fill-opacity="0.88"/>
        <rect x="586" y="56" width="14" height="6" fill="#FFFFFF" fill-opacity="0.88"/>
      </g>
      <g class="cloud2">
        <rect x="670" y="84" width="32" height="8" fill="#FFFFFF" fill-opacity="0.82"/>
        <rect x="678" y="78" width="16" height="6" fill="#FFFFFF" fill-opacity="0.82"/>
      </g>`;
  } else {
    skyObjects = `
      <rect x="648" y="96" width="24" height="16" fill="#FFD166" fill-opacity="0.9"/>
      <rect x="590" y="62" width="3" height="3" fill="#FFF3B0" class="twinkle1"/>
      <rect x="708" y="58" width="3" height="3" fill="#EEF2FF" class="twinkle2"/>
      <g class="cloud1">
        <rect x="595" y="84" width="26" height="6" fill="#F7768E" fill-opacity="0.55"/>
      </g>`;
  }

  const rainLayer = isRainy
    ? `<g class="rain">
        <rect x="585" y="50" width="2" height="10" fill="#7AA2F7" fill-opacity="0.7"/>
        <rect x="625" y="70" width="2" height="10" fill="#7AA2F7" fill-opacity="0.7"/>
        <rect x="665" y="48" width="2" height="10" fill="#7AA2F7" fill-opacity="0.7"/>
        <rect x="705" y="68" width="2" height="10" fill="#7AA2F7" fill-opacity="0.7"/>
        <rect x="740" y="54" width="2" height="10" fill="#7AA2F7" fill-opacity="0.7"/>
      </g>`
    : "";

  const bioSvg = bioLines
    .map(
      (line, i) =>
        `<text x="36" y="${156 + i * 19}" class="sans" font-size="13.5" fill="${t.muted}">${esc(line)}</text>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="970" height="270" viewBox="0 0 970 270" fill="none">
  <defs>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="970" y2="270" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.blue}"/>
      <stop offset="50%" stop-color="${t.lavender}"/>
      <stop offset="100%" stop-color="${t.rose}"/>
    </linearGradient>
    <linearGradient id="skyGrad" x1="0" y1="44" x2="0" y2="144" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${sky.top}"/>
      <stop offset="100%" stop-color="${sky.bottom}"/>
    </linearGradient>
    <clipPath id="studioClip">
      <rect x="530" y="20" width="414" height="230" rx="16"/>
    </clipPath>
    <clipPath id="windowClip">
      <rect x="562" y="44" width="202" height="96"/>
    </clipPath>
  </defs>
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
    .px { shape-rendering: crispEdges; }
    @keyframes pulseDot {
      0% { transform: scale(1); opacity: 0.8; }
      75% { transform: scale(2.4); opacity: 0; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    @keyframes drawInk {
      0% { stroke-dashoffset: 360; opacity: 0.4; }
      55% { stroke-dashoffset: 0; opacity: 1; }
      85% { stroke-dashoffset: 0; opacity: 1; }
      100% { stroke-dashoffset: -360; opacity: 0.4; }
    }
    @keyframes bobSlow {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
    }
    @keyframes twinkle {
      0%, 100% { opacity: 0.25; }
      50% { opacity: 1; }
    }
    @keyframes driftCloud {
      0% { transform: translateX(-12px); }
      50% { transform: translateX(18px); }
      100% { transform: translateX(-12px); }
    }
    @keyframes steamUp {
      0% { transform: translateY(0px); opacity: 0; }
      30% { opacity: 0.85; }
      100% { transform: translateY(-18px); opacity: 0; }
    }
    @keyframes typing {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @keyframes blinkEyes {
      0%, 92%, 100% { opacity: 1; }
      95%, 98% { opacity: 0; }
    }
    @keyframes codeGlow {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 1; }
    }
    @keyframes wagTail {
      0%, 100% { transform: rotate(-12deg); }
      50% { transform: rotate(16deg); }
    }
    @keyframes walkBuddy {
      0% { transform: translateX(0px) translateY(0px); }
      25% { transform: translateX(95px) translateY(-3px); }
      50% { transform: translateX(190px) translateY(0px); }
      75% { transform: translateX(95px) translateY(-3px); }
      100% { transform: translateX(0px) translateY(0px); }
    }
    @keyframes rainFall {
      0% { transform: translateY(-12px); opacity: 0; }
      40% { opacity: 0.85; }
      100% { transform: translateY(48px); opacity: 0; }
    }
    .ping { animation: pulseDot 2.2s ease-out infinite; }
    .ink { stroke-dasharray: 360; animation: drawInk 5.5s ease-in-out infinite; }
    .bob1 { animation: bobSlow 3.2s ease-in-out infinite; }
    .bob2 { animation: bobSlow 4s ease-in-out infinite 0.7s; }
    .twinkle1 { animation: twinkle 2.1s ease-in-out infinite; }
    .twinkle2 { animation: twinkle 2.9s ease-in-out infinite 0.6s; }
    .twinkle3 { animation: twinkle 2.5s ease-in-out infinite 1.2s; }
    .cloud1 { animation: driftCloud 12s ease-in-out infinite; }
    .cloud2 { animation: driftCloud 16s ease-in-out infinite 2s; }
    .steam1 { animation: steamUp 2.2s ease-out infinite; }
    .steam2 { animation: steamUp 2.2s ease-out infinite 0.75s; }
    .steam3 { animation: steamUp 2.2s ease-out infinite 1.5s; }
    .typeL { animation: typing 0.35s steps(2) infinite; }
    .typeR { animation: typing 0.35s steps(2) infinite 0.17s; }
    .blink { animation: blinkEyes 4.5s infinite; }
    .code1 { animation: codeGlow 1.6s ease-in-out infinite; }
    .code2 { animation: codeGlow 1.6s ease-in-out infinite 0.55s; }
    .tail { animation: wagTail 1.8s ease-in-out infinite; }
    .buddy { animation: walkBuddy 9s ease-in-out infinite; }
    .rain { animation: rainFall 1.1s linear infinite; }
  </style>

  <!-- Main Card Frame -->
  <rect x="1" y="1" width="968" height="268" rx="20" fill="${t.bg}" stroke="url(#accentGrad)" stroke-opacity="0.55" stroke-width="1.5"/>

  <!-- Left Column: Identity, Animated Calligraphy Flourish & Live HUD -->
  <g transform="translate(42, 36)">
    <circle cx="0" cy="0" r="4.5" fill="${t.mint}" class="ping"/>
    <circle cx="0" cy="0" r="4" fill="${t.mint}"/>
  </g>
  <text x="56" y="40" class="mono" font-size="11" font-weight="600" letter-spacing="1.3" fill="${t.mint}">LIVE STUDIO · AMMAN, JO</text>

  <text x="36" y="88" class="sans" font-size="34" font-weight="700" fill="${t.text}">${name}</text>
  <!-- Animated Calligraphy Ink Stroke -->
  <path d="M 36 102 C 98 92, 162 114, 248 99 C 294 91, 324 105, 356 97" stroke="url(#accentGrad)" stroke-width="3" stroke-linecap="round" fill="none" class="ink"/>

  <text x="36" y="130" class="sans" font-size="14" font-weight="600" fill="${t.lavender}">${role}</text>
  ${bioSvg}

  <!-- Floating Pixel Accents (Chess Knight & Sparkles) -->
  <g class="bob1 px" transform="translate(432, 38)">
    <!-- Pixel Chess Knight -->
    <rect x="10" y="0" width="8" height="4" fill="${t.lavender}"/>
    <rect x="6" y="4" width="16" height="4" fill="${t.lavender}"/>
    <rect x="4" y="8" width="20" height="4" fill="${t.blue}"/>
    <rect x="2" y="12" width="10" height="4" fill="${t.blue}"/>
    <rect x="14" y="12" width="10" height="4" fill="${t.blue}"/>
    <rect x="12" y="16" width="12" height="4" fill="${t.blue}"/>
    <rect x="8" y="20" width="16" height="4" fill="${t.lavender}"/>
    <rect x="4" y="24" width="24" height="4" fill="${t.rose}"/>
    <rect x="10" y="8" width="3" height="3" fill="${t.bg}"/>
  </g>
  <g class="twinkle1 px" transform="translate(476, 30)">
    <rect x="4" y="0" width="3" height="11" fill="${t.mint}"/>
    <rect x="0" y="4" width="11" height="3" fill="${t.mint}"/>
  </g>
  <g class="bob2 px" transform="translate(480, 74)">
    <rect x="3" y="0" width="2" height="8" fill="${t.rose}"/>
    <rect x="0" y="3" width="8" height="2" fill="${t.rose}"/>
  </g>

  <!-- Integrated Live Amman HUD Pill -->
  <rect x="36" y="196" width="468" height="54" rx="13" fill="${t.pillBg}" stroke="${t.border}" stroke-width="1.2"/>
  <text x="52" y="218" class="mono" font-size="12.5" font-weight="700" fill="${t.text}">🕒 ${esc(timeStr)}</text>
  <text x="150" y="218" class="sans" font-size="12.5" fill="${t.muted}">·  ${esc(tempLabel)}</text>
  <text x="52" y="238" class="sans" font-size="12.5" font-weight="600" fill="${t.rose}">☕ ${esc(coffee)}</text>
  <text x="488" y="238" text-anchor="end" class="mono" font-size="12" fill="${t.blue}">👀 ${esc(viewsStr)} views</text>

  <!-- Right Column: Living Pixel-Art Desk & Dynamic Amman Window -->
  <g clip-path="url(#studioClip)" class="px">
    <!-- Cozy Room Wall -->
    <rect x="530" y="20" width="414" height="230" fill="${t.wall}"/>

    <!-- Pixel Window Frame -->
    <rect x="556" y="38" width="214" height="108" fill="${t.windowFrame}"/>
    <g clip-path="url(#windowClip)">
      <rect x="562" y="44" width="202" height="96" fill="url(#skyGrad)"/>
      ${skyObjects}
      ${rainLayer}
    </g>
    <!-- Window Mullions & Sill -->
    <rect x="661" y="44" width="4" height="96" fill="${t.windowFrame}"/>
    <rect x="562" y="92" width="202" height="4" fill="${t.windowFrame}"/>
    <rect x="550" y="144" width="226" height="8" fill="${t.deskTop}"/>

    <!-- Pixel Potted Plant on Left Sill -->
    <rect x="568" y="132" width="14" height="12" fill="${t.rose}"/>
    <rect x="566" y="130" width="18" height="4" fill="${t.rose}"/>
    <rect x="572" y="122" width="4" height="8" fill="${t.mint}"/>
    <rect x="568" y="120" width="6" height="4" fill="${t.mint}"/>
    <rect x="576" y="118" width="6" height="6" fill="${t.mint}"/>

    <!-- Pixel Cat Sitting on Right Windowsill with Wagging Tail -->
    <g transform="translate(736, 138)">
      <g class="tail">
        <rect x="0" y="-2" width="14" height="4" fill="${t.lavender}"/>
        <rect x="12" y="-6" width="4" height="6" fill="${t.lavender}"/>
      </g>
    </g>
    <rect x="716" y="124" width="20" height="20" fill="${t.lavender}"/>
    <rect x="718" y="114" width="16" height="12" fill="${t.lavender}"/>
    <rect x="718" y="110" width="4" height="4" fill="${t.lavender}"/>
    <rect x="730" y="110" width="4" height="4" fill="${t.lavender}"/>
    <rect x="722" y="118" width="2" height="2" fill="${t.bg}"/>
    <rect x="728" y="118" width="2" height="2" fill="${t.bg}"/>

    <!-- Floating Bookshelf on Right Wall -->
    <rect x="794" y="88" width="128" height="8" fill="${t.deskTop}"/>
    <rect x="802" y="64" width="10" height="24" fill="${t.rose}"/>
    <rect x="814" y="68" width="10" height="20" fill="${t.blue}"/>
    <rect x="826" y="62" width="12" height="26" fill="${t.lavender}"/>
    <rect x="840" y="70" width="10" height="18" fill="${t.mint}"/>
    <!-- Leaning Book & Sparkle -->
    <rect x="866" y="76" width="24" height="6" fill="${t.blue}"/>
    <rect x="868" y="82" width="24" height="6" fill="${t.rose}"/>
    <g class="twinkle2" transform="translate(902, 56)">
      <rect x="3" y="0" width="2" height="8" fill="${t.mint}"/>
      <rect x="0" y="3" width="8" height="2" fill="${t.mint}"/>
    </g>

    <!-- Studio Desk Surface -->
    <rect x="530" y="194" width="414" height="8" fill="${t.deskTop}"/>
    <rect x="530" y="202" width="414" height="48" fill="${t.desk}"/>

    <!-- Pixel Developer Figurine Sitting & Typing -->
    <g transform="translate(618, 126)">
      <!-- Hair back -->
      <rect x="8" y="4" width="32" height="34" fill="#1F1B2E"/>
      <rect x="4" y="10" width="40" height="26" fill="#1F1B2E"/>
      <!-- Head / Face -->
      <rect x="12" y="10" width="24" height="22" fill="#FAD4C0"/>
      <!-- Hair bangs -->
      <rect x="10" y="6" width="28" height="8" fill="#1F1B2E"/>
      <rect x="10" y="14" width="6" height="6" fill="#1F1B2E"/>
      <!-- Cozy Headphones -->
      <rect x="6" y="16" width="5" height="12" fill="${t.rose}"/>
      <rect x="37" y="16" width="5" height="12" fill="${t.rose}"/>
      <rect x="10" y="2" width="28" height="4" fill="${t.rose}"/>
      <!-- Blinking Eyes -->
      <g class="blink">
        <rect x="18" y="20" width="3" height="4" fill="#1A2238"/>
        <rect x="29" y="20" width="3" height="4" fill="#1A2238"/>
      </g>
      <!-- Subtle smile/blush -->
      <rect x="15" y="24" width="3" height="2" fill="#F7768E" fill-opacity="0.6"/>
      <rect x="32" y="24" width="3" height="2" fill="#F7768E" fill-opacity="0.6"/>
      <!-- Sweater Torso -->
      <rect x="8" y="34" width="32" height="34" fill="${t.blue}"/>
      <rect x="16" y="34" width="16" height="6" fill="${t.lavender}"/>
      <!-- Typing Hands -->
      <rect x="34" y="56" width="12" height="8" fill="#FAD4C0" class="typeL"/>
      <rect x="42" y="60" width="12" height="8" fill="#FAD4C0" class="typeR"/>
    </g>

    <!-- Glowing Pixel Laptop -->
    <g transform="translate(686, 152)">
      <!-- Screen Lid -->
      <rect x="10" y="0" width="52" height="36" fill="#2A3454"/>
      <rect x="14" y="4" width="44" height="28" fill="#0D1326"/>
      <!-- Animated Glowing Code Lines -->
      <rect x="18" y="8" width="22" height="3" fill="${t.mint}" class="code1"/>
      <rect x="18" y="14" width="30" height="3" fill="${t.blue}" class="code2"/>
      <rect x="22" y="20" width="18" height="3" fill="${t.lavender}" class="code1"/>
      <rect x="18" y="26" width="26" height="3" fill="${t.rose}" class="code2"/>
      <!-- Keyboard Base -->
      <rect x="0" y="36" width="66" height="6" fill="#465580"/>
    </g>

    <!-- Steaming Pixel Coffee Mug -->
    <g transform="translate(778, 174)">
      <rect x="4" y="-8" width="3" height="6" fill="${t.text}" class="steam1"/>
      <rect x="10" y="-12" width="3" height="6" fill="${t.lavender}" class="steam2"/>
      <rect x="16" y="-7" width="3" height="6" fill="${t.text}" class="steam3"/>
      <rect x="2" y="2" width="18" height="18" fill="${t.rose}"/>
      <rect x="20" y="6" width="6" height="10" fill="${t.rose}"/>
      <rect x="20" y="9" width="3" height="4" fill="${t.wall}"/>
      <rect x="5" y="4" width="12" height="3" fill="#4A2C2A"/>
    </g>

    <!-- Stacked Mystery Books on Desk -->
    <g transform="translate(830, 174)">
      <rect x="4" y="12" width="46" height="8" fill="${t.blue}"/>
      <rect x="0" y="4" width="42" height="8" fill="${t.lavender}"/>
      <rect x="8" y="-2" width="32" height="6" fill="${t.mint}"/>
    </g>

    <!-- Walking Pixel Star-Sprite Companion along Bottom Desk Front -->
    <g class="buddy" transform="translate(560, 214)">
      <rect x="6" y="0" width="12" height="4" fill="${t.mint}"/>
      <rect x="2" y="4" width="20" height="12" fill="${t.mint}"/>
      <rect x="6" y="16" width="4" height="4" fill="${t.mint}"/>
      <rect x="14" y="16" width="4" height="4" fill="${t.mint}"/>
      <rect x="7" y="8" width="3" height="3" fill="#0F1424"/>
      <rect x="15" y="8" width="3" height="3" fill="#0F1424"/>
      <rect x="4" y="11" width="3" height="2" fill="${t.rose}"/>
      <rect x="18" y="11" width="3" height="2" fill="${t.rose}"/>
    </g>
  </g>
  <rect x="530" y="20" width="414" height="230" rx="16" stroke="${t.border}" stroke-width="1.5"/>
</svg>`;

  return svgResponse(svg);
}

async function handleOffClock(t) {
  const profile = await fetchProfile();
  const off = profile.offTheClock || {
    reading: "Mystery & non-fiction picks",
    music: "Low-volume tracks with lyrics",
    craft: "UI/UX wireframes, hand-lettered calligraphy & visual art",
  };

  const reading = stripPrefix(off.reading, ["currently reading:", "reading:"]);
  const music = stripPrefix(off.music, ["study vibe:", "music:", "now playing:"]);
  const craft = off.craft || "";

  const rLines = wrapLines(reading, 28, 2);
  const mLines = wrapLines(music, 22, 2);
  const cLines = wrapLines(craft, 28, 2);

  const renderLines = (lines, x, yStart) =>
    lines
      .map(
        (l, i) =>
          `<text x="${x}" y="${yStart + i * 20}" class="sans" font-size="13.5" fill="${t.text}">${esc(l)}</text>`
      )
      .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="970" height="150" viewBox="0 0 970 150" fill="none">
  <defs>
    <linearGradient id="ocGrad" x1="0" y1="0" x2="970" y2="150" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.blue}"/>
      <stop offset="50%" stop-color="${t.lavender}"/>
      <stop offset="100%" stop-color="${t.rose}"/>
    </linearGradient>
  </defs>
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
    .px { shape-rendering: crispEdges; }
    @keyframes floatBook {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
    }
    @keyframes spinVinyl {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes eqBar {
      0%, 100% { transform: scaleY(0.25); }
      50% { transform: scaleY(1); }
    }
    @keyframes drawSwirl {
      0% { stroke-dashoffset: 130; }
      60% { stroke-dashoffset: 0; }
      100% { stroke-dashoffset: -130; }
    }
    .bookBob { animation: floatBook 3s ease-in-out infinite; }
    .spin { animation: spinVinyl 4.5s linear infinite; }
    .eq1 { animation: eqBar 0.75s ease-in-out infinite; }
    .eq2 { animation: eqBar 0.6s ease-in-out infinite 0.15s; }
    .eq3 { animation: eqBar 0.85s ease-in-out infinite 0.3s; }
    .eq4 { animation: eqBar 0.65s ease-in-out infinite 0.1s; }
    .eq5 { animation: eqBar 0.8s ease-in-out infinite 0.25s; }
    .swirl { stroke-dasharray: 130; animation: drawSwirl 4s ease-in-out infinite; }
  </style>

  <rect x="1" y="1" width="968" height="148" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>
  <text x="28" y="32" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="${t.muted}">OFF THE CLOCK · LIVE</text>
  <line x1="324" y1="48" x2="324" y2="124" stroke="${t.border}"/>
  <line x1="652" y1="48" x2="652" y2="124" stroke="${t.border}"/>

  <!-- Col 1: Floating Pixel Book -->
  <g transform="translate(30, 74)">
    <g class="bookBob px">
      <rect x="0" y="4" width="18" height="24" fill="${t.blue}"/>
      <rect x="18" y="4" width="18" height="24" fill="${t.lavender}"/>
      <rect x="3" y="7" width="12" height="18" fill="${t.bg}"/>
      <rect x="21" y="7" width="12" height="18" fill="${t.bg}"/>
      <rect x="6" y="11" width="6" height="2" fill="${t.blue}"/>
      <rect x="6" y="16" width="6" height="2" fill="${t.blue}"/>
      <rect x="24" y="11" width="6" height="2" fill="${t.rose}"/>
      <rect x="24" y="16" width="6" height="2" fill="${t.rose}"/>
    </g>
  </g>
  <text x="82" y="64" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.blue}">READING</text>
  ${renderLines(rLines, 82, 88)}

  <!-- Col 2: Spinning Vinyl + Bouncing Equalizer -->
  <g transform="translate(366, 92)">
    <g class="spin">
      <circle cx="0" cy="0" r="21" fill="#1F2640" stroke="${t.lavender}" stroke-width="1.5"/>
      <circle cx="0" cy="0" r="14" stroke="${t.muted}" stroke-opacity="0.35" stroke-width="1"/>
      <circle cx="0" cy="0" r="7" fill="${t.rose}"/>
      <circle cx="0" cy="0" r="2.2" fill="${t.bg}"/>
      <rect x="-1.5" y="-19" width="3" height="5" rx="1" fill="${t.mint}"/>
    </g>
  </g>
  <g transform="translate(398, 110)">
    <rect x="0" y="-26" width="4" height="26" rx="2" fill="${t.blue}" class="eq1"/>
    <rect x="7" y="-26" width="4" height="26" rx="2" fill="${t.lavender}" class="eq2"/>
    <rect x="14" y="-26" width="4" height="26" rx="2" fill="${t.rose}" class="eq3"/>
    <rect x="21" y="-26" width="4" height="26" rx="2" fill="${t.mint}" class="eq4"/>
    <rect x="28" y="-26" width="4" height="26" rx="2" fill="${t.blue}" class="eq5"/>
  </g>
  <text x="444" y="64" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.rose}">MUSIC VIBE</text>
  ${renderLines(mLines, 444, 88)}

  <!-- Col 3: Animated Calligraphy Ink Stroke -->
  <g transform="translate(668, 66)">
    <rect x="0" y="0" width="44" height="44" rx="12" fill="${t.card2}" stroke="${t.border}"/>
    <path d="M 8 31 C 14 10, 26 36, 36 13" stroke="url(#ocGrad)" stroke-width="3" stroke-linecap="round" fill="none" class="swirl"/>
    <circle cx="36" cy="13" r="2.5" fill="${t.mint}"/>
  </g>
  <text x="726" y="64" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.lavender}">VISUAL CRAFT</text>
  ${renderLines(cLines, 726, 88)}
</svg>`;

  return svgResponse(svg);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mode = url.searchParams.get("theme") === "light" ? "light" : "dark";
    const theme = THEMES[mode];

    if (url.pathname === "/hero.svg" || url.pathname === "/status.svg") {
      return handleHero(url, env, ctx, theme);
    }
    if (url.pathname === "/off-clock.svg") {
      return handleOffClock(theme);
    }

    return new Response("Naheel Live Pixel Studio Worker is running. Routes: /hero.svg, /off-clock.svg", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};