const PROFILE_RAW_URL =
  "https://raw.githubusercontent.com/naheelalhaddad/naheelalhaddad/main/profile.json";

const THEMES = {
  dark: {
    bg: "#161B22",
    sub_bg: "#21262D",
    border: "#30363D",
    text: "#F0F6FC",
    muted: "#8B949E",
    accent: "#E08E45",
    live: "#3FB950",
  },
  light: {
    bg: "#F6F8FA",
    sub_bg: "#EAECEF",
    border: "#D0D7DE",
    text: "#1F2328",
    muted: "#57606A",
    accent: "#C26D23",
    live: "#1A7F37",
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
    lines[maxLines - 1] = last.slice(0, Math.max(maxChars - 1, 1)).replace(/[.,:; ]+$/, "") + "…";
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

function weatherLabel(code) {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code === 45 || code === 48) return "Misty";
  if (code >= 51 && code <= 57) return "Light drizzle";
  if (code >= 61 && code <= 67) return "Rainy";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorm";
  return "Mild";
}

function coffeeByHour(hour) {
  if (hour >= 6 && hour < 11) return "Morning espresso / Turkish";
  if (hour >= 11 && hour < 16) return "Afternoon iced coffee";
  if (hour >= 16 && hour < 22) return "Evening study brew";
  return "Recharging for tomorrow";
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

async function handleStatus(url, env, ctx, t) {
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

  let weatherStr = "Amman · UTC+3";
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=31.9539&longitude=35.9106&current=temperature_2m,weather_code&timezone=Asia%2FAmman",
      { cf: { cacheTtl: 600, cacheEverything: true } }
    );
    if (res.ok) {
      const data = await res.json();
      const temp = Math.round(data.current.temperature_2m);
      weatherStr = `${temp}°C · ${weatherLabel(data.current.weather_code)} · UTC+3`;
    }
  } catch {
    // Fallback to default label if Open-Meteo is unreachable
  }

  let viewsStr = "Live";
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
      viewsStr = "Active";
    }
  }

  const coffee = coffeeByHour(hour24);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220" viewBox="0 0 380 220" fill="none">
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.75; }
      70% { transform: scale(2.2); opacity: 0; }
      100% { transform: scale(2.2); opacity: 0; }
    }
    .ping { transform-origin: 34px 33px; animation: pulse 2.2s ease-out infinite; }
  </style>
  <rect x="1" y="1" width="378" height="218" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>
  <circle cx="34" cy="33" r="4.5" fill="${t.live}" class="ping"/>
  <circle cx="34" cy="33" r="4" fill="${t.live}"/>
  <text x="48" y="37" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="${t.muted}">LIVE · AMMAN</text>
  <text x="28" y="84" class="sans" font-size="30" font-weight="700" fill="${t.text}">${esc(timeStr)}</text>
  <text x="28" y="108" class="sans" font-size="13.5" fill="${t.muted}">${esc(weatherStr)}</text>
  <line x1="28" y1="130" x2="352" y2="130" stroke="${t.border}"/>
  <text x="28" y="158" class="sans" font-size="13.5" font-weight="600" fill="${t.accent}">☕ Coffee</text>
  <text x="118" y="158" class="sans" font-size="13.5" fill="${t.text}">${esc(coffee)}</text>
  <text x="28" y="188" class="sans" font-size="13.5" font-weight="600" fill="${t.muted}">👀 Views</text>
  <text x="118" y="188" class="mono" font-size="13" fill="${t.text}">${esc(viewsStr)}</text>
</svg>`;

  return svgResponse(svg);
}

async function handleOffClock(t) {
  let off = {
    reading: "Mystery & non-fiction picks",
    music: "Low-volume tracks with lyrics",
    craft: "UI/UX wireframes, hand-lettered calligraphy & visual art",
  };

  try {
    const res = await fetch(PROFILE_RAW_URL, {
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (res.ok) {
      const profile = await res.json();
      if (profile.offTheClock) off = profile.offTheClock;
    }
  } catch {
    // Fallback to defaults above
  }

  const reading = stripPrefix(off.reading, ["currently reading:", "reading:"]);
  const music = stripPrefix(off.music, ["study vibe:", "music:", "now playing:"]);
  const craft = off.craft || "";

  const cols = [
    { label: "READING", lines: wrapLines(reading, 36, 2), x: 28 },
    { label: "MUSIC VIBE", lines: wrapLines(music, 36, 2), x: 352 },
    { label: "VISUAL CRAFT", lines: wrapLines(craft, 36, 2), x: 676 },
  ];

  const colsSvg = cols
    .map((col) => {
      const header = `<text x="${col.x}" y="60" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.accent}">${col.label}</text>`;
      const rows = col.lines
        .map(
          (line, i) =>
            `<text x="${col.x}" y="${83 + i * 20}" class="sans" font-size="13.5" fill="${t.text}">${esc(line)}</text>`
        )
        .join("");
      return header + rows;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="970" height="135" viewBox="0 0 970 135" fill="none">
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>
  <rect x="1" y="1" width="968" height="133" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>
  <text x="28" y="32" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="${t.muted}">OFF THE CLOCK · LIVE</text>
  <line x1="332" y1="48" x2="332" y2="112" stroke="${t.border}"/>
  <line x1="656" y1="48" x2="656" y2="112" stroke="${t.border}"/>
  ${colsSvg}
</svg>`;

  return svgResponse(svg);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mode = url.searchParams.get("theme") === "light" ? "light" : "dark";
    const theme = THEMES[mode];

    if (url.pathname === "/status.svg") {
      return handleStatus(url, env, ctx, theme);
    }
    if (url.pathname === "/off-clock.svg") {
      return handleOffClock(theme);
    }

    return new Response("Naheel Profile Live Worker is running. Routes: /status.svg, /off-clock.svg", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};