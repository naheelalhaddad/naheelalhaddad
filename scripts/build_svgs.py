import html
import json
import os
import textwrap
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFILE_PATH = ROOT / "profile.json"
ASSETS_DIR = ROOT / "assets"
ASSETS_DIR.mkdir(exist_ok=True)

THEMES = {
    "dark": {
        "bg": "#131829",
        "sub_bg": "#1B2238",
        "border": "#2B3657",
        "text": "#EEF2FF",
        "muted": "#94A3C8",
        "blue": "#7AA2F7",
        "lavender": "#BB9AF7",
        "rose": "#F7768E",
        "mint": "#73DACA",
        "pill_bg": "#1E2744",
    },
    "light": {
        "bg": "#F5F8FF",
        "sub_bg": "#EAF0FC",
        "border": "#CCD8EE",
        "text": "#1A2238",
        "muted": "#546282",
        "blue": "#3B66D1",
        "lavender": "#7C52D8",
        "rose": "#D6456B",
        "mint": "#0D9488",
        "pill_bg": "#E1E9FA",
    },
}

FONT_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"


def esc(text: str) -> str:
    return html.escape(str(text or ""), quote=True)


def wrap_lines(text: str, width: int, max_lines: int = 2) -> list[str]:
    lines = textwrap.wrap(str(text or ""), width=width)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1].rstrip(" .,:;")[: max(width - 1, 1)] + "…"
    return lines or [""]


def format_pushed_date(pushed_at: str) -> str:
    if not pushed_at:
        return "Active"
    dt = datetime.fromisoformat(pushed_at.replace("Z", "+00:00"))
    days = (datetime.now(timezone.utc) - dt).days
    if days <= 0:
        return "Today"
    if days < 30:
        return f"{days}d ago"
    return dt.strftime("%b %d")


def fetch_repo_badge(repo: str, fallback: str = "Live project") -> str:
    if not repo or "/" not in repo:
        return fallback

    url = f"https://api.github.com/repos/{repo}"
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "naheel-profile-sync",
    }
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            info = json.loads(resp.read().decode("utf-8"))
        stars = int(info.get("stargazers_count", 0))
        date_str = format_pushed_date(info.get("pushed_at", ""))
        if stars > 0:
            return f"★ {stars} · {date_str}"
        return f"Updated {date_str}"
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
        return fallback


def svg_wrap(w: int, h: int, body: str, extra_css: str = "", defs: str = "") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" fill="none">
  {defs}
  <style>
    .sans {{ font-family: {FONT_SANS}; }}
    .mono {{ font-family: {FONT_MONO}; }}
    .px {{ shape-rendering: crispEdges; }}
    {extra_css}
  </style>
  {body}
</svg>
"""


def build_banner(data: dict, t: dict) -> str:
    ann = data.get("announcement", {})
    text = esc(ann.get("text", "Open to opportunities"))
    cta = esc(ann.get("ctaLabel", "Let's connect"))
    defs = f"""<defs>
    <linearGradient id="bGrad" x1="0" y1="0" x2="970" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="{t['blue']}"/>
      <stop offset="50%" stop-color="{t['lavender']}"/>
      <stop offset="100%" stop-color="{t['rose']}"/>
    </linearGradient>
    <linearGradient id="shimmer" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="{t['lavender']}" stop-opacity="0"/>
      <stop offset="50%" stop-color="{t['lavender']}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="{t['lavender']}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="bClip"><rect x="1" y="1" width="968" height="54" rx="16"/></clipPath>
  </defs>"""
    css = """
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.8; }
      70% { transform: scale(2.3); opacity: 0; }
      100% { transform: scale(2.3); opacity: 0; }
    }
    @keyframes sweep {
      0% { transform: translateX(-260px); }
      100% { transform: translateX(1100px); }
    }
    .ping { animation: pulse 2.2s ease-out infinite; }
    .shine { animation: sweep 5.5s ease-in-out infinite; }
    """
    body = f"""
  <rect x="1" y="1" width="968" height="54" rx="16" fill="{t['bg']}" stroke="url(#bGrad)" stroke-opacity="0.55" stroke-width="1.5"/>
  <g clip-path="url(#bClip)">
    <rect x="0" y="0" width="220" height="56" fill="url(#shimmer)" class="shine"/>
  </g>
  <g transform="translate(28, 28)">
    <circle cx="0" cy="0" r="4.5" fill="{t['mint']}" class="ping"/>
    <circle cx="0" cy="0" r="4" fill="{t['mint']}"/>
  </g>
  <text x="46" y="33" class="sans" font-size="14" font-weight="500" fill="{t['text']}">{text}</text>
  <rect x="814" y="13" width="140" height="30" rx="15" fill="{t['pill_bg']}" stroke="{t['lavender']}" stroke-opacity="0.55"/>
  <text x="884" y="32.5" text-anchor="middle" class="sans" font-size="12.5" font-weight="600" fill="{t['lavender']}">{cta} →</text>
"""
    return svg_wrap(970, 56, body, css, defs)


def build_project(proj: dict, badge: str, idx: int, t: dict) -> str:
    accents = [t["blue"], t["lavender"], t["rose"]]
    accent = accents[(idx - 1) % len(accents)]
    name = esc(proj.get("name", "Project"))
    repo = proj.get("repo", "")
    repo_short = esc(repo.split("/")[-1] if repo else "project")
    tagline_lines = wrap_lines(proj.get("tagline", ""), width=33, max_lines=2)
    tags = proj.get("tags", [])[:3]

    tag_svg = []
    x = 24
    for tag in tags:
        tw = len(tag) * 6.8 + 18
        if x + tw > 292:
            break
        tag_svg.append(
            f'<rect x="{x:.0f}" y="138" width="{tw:.0f}" height="22" rx="11" fill="{t["pill_bg"]}" stroke="{t["border"]}"/>'
            f'<text x="{x + tw/2:.1f}" y="152.5" text-anchor="middle" class="mono" font-size="10.5" fill="{t["muted"]}">{esc(tag)}</text>'
        )
        x += tw + 6

    lines_svg = "".join(
        f'<text x="24" y="{96 + i * 19}" class="sans" font-size="13" fill="{t["muted"]}">{esc(line)}</text>'
        for i, line in enumerate(tagline_lines)
    )
    delay = (idx - 1) * 0.7
    css = f"""
    @keyframes twinkle {{
      0%, 100% {{ opacity: 0.35; }}
      50% {{ opacity: 1; }}
    }}
    .star {{ animation: twinkle 2.4s ease-in-out infinite {delay}s; }}
    """
    body = f"""
  <rect x="1" y="1" width="313" height="206" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <!-- Pixel Corner Accents -->
  <rect x="14" y="14" width="4" height="4" fill="{accent}" class="px"/>
  <rect x="297" y="190" width="4" height="4" fill="{accent}" class="px"/>
  <text x="26" y="35" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.2" fill="{accent}">QUEST 0{idx}</text>
  <!-- Twinkling Pixel Sparkle -->
  <g class="star px" transform="translate(279, 25)">
    <rect x="4" y="0" width="2" height="10" fill="{accent}"/>
    <rect x="0" y="4" width="10" height="2" fill="{accent}"/>
  </g>
  <text x="24" y="68" class="sans" font-size="18.5" font-weight="700" fill="{t['text']}">{name}</text>
  {lines_svg}
  {"".join(tag_svg)}
  <line x1="24" y1="174" x2="291" y2="174" stroke="{t['border']}"/>
  <text x="24" y="193" class="mono" font-size="11" fill="{t['muted']}">{repo_short}</text>
  <text x="291" y="193" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="{t['mint']}">{esc(badge)}</text>
"""
    return svg_wrap(315, 208, body, css)


def build_highlights(data: dict, t: dict) -> str:
    items = data.get("highlights", [])[:2]
    colors = [t["blue"], t["rose"]]
    blocks = []
    for idx, item in enumerate(items):
        y = 58 + idx * 78
        c = colors[idx % len(colors)]
        org = esc(item.get("org", ""))
        role = esc(item.get("role", ""))
        detail = esc(wrap_lines(item.get("detail", ""), width=58, max_lines=1)[0])
        blocks.append(f"""
  <rect x="30" y="{y + 10}" width="3" height="46" rx="1.5" fill="{c}" fill-opacity="0.45"/>
  <g transform="translate(31.5, {y + 10})">
    <circle cx="0" cy="0" r="5" fill="{c}" class="node{idx + 1}"/>
    <circle cx="0" cy="0" r="3.5" fill="{c}"/>
  </g>
  <text x="48" y="{y + 14}" class="sans" font-size="15.5" font-weight="700" fill="{t['text']}">{org}</text>
  <text x="48" y="{y + 34}" class="sans" font-size="13" font-weight="600" fill="{c}">{role}</text>
  <text x="48" y="{y + 53}" class="sans" font-size="12.5" fill="{t['muted']}">{detail}</text>
""")
    css = """
    @keyframes glowNode {
      0%, 100% { opacity: 0.25; transform: scale(1); }
      50% { opacity: 0.7; transform: scale(1.7); }
    }
    .node1 { animation: glowNode 2.6s ease-in-out infinite; }
    .node2 { animation: glowNode 2.6s ease-in-out infinite 1.3s; }
    """
    body = f"""
  <rect x="1" y="1" width="538" height="222" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="28" y="36" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">HIGHLIGHTS &amp; LEADERSHIP</text>
  {"".join(blocks)}
"""
    return svg_wrap(540, 224, body, css)


def build_leveling_up(data: dict, t: dict) -> str:
    items = data.get("levelingUp", [])[:2]
    xp_specs = [
        {"filled": 9, "total": 14, "color": t["lavender"]},
        {"filled": 6, "total": 14, "color": t["mint"]},
    ]
    blocks = []
    for idx, item in enumerate(items):
        y = 52 + idx * 80
        spec = xp_specs[idx % len(xp_specs)]
        title = esc(wrap_lines(item.get("title", ""), width=29, max_lines=1)[0])
        status = esc(item.get("status", "Active"))
        detail = esc(wrap_lines(item.get("detail", ""), width=44, max_lines=1)[0])
        sw = max(len(status) * 6.8 + 18, 68)
        sx = 404 - sw - 12

        # Segmented Pixel XP Bar
        segs = []
        for s in range(spec["total"]):
            bx = 38 + s * 16
            is_filled = s < spec["filled"]
            fill_c = spec["color"] if is_filled else t["border"]
            cls = f"xpPulse{(s % 3) + 1}" if is_filled else ""
            segs.append(
                f'<rect x="{bx}" y="{y + 52}" width="12" height="6" rx="1.5" fill="{fill_c}" class="{cls}"/>'
            )

        blocks.append(f"""
  <rect x="24" y="{y}" width="382" height="70" rx="12" fill="{t['sub_bg']}" stroke="{t['border']}"/>
  <text x="38" y="{y + 23}" class="sans" font-size="14" font-weight="700" fill="{t['text']}">{title}</text>
  <rect x="{sx:.0f}" y="{y + 9}" width="{sw:.0f}" height="20" rx="10" fill="{t['pill_bg']}" stroke="{spec['color']}" stroke-opacity="0.5"/>
  <text x="{sx + sw/2:.1f}" y="{y + 22.5}" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="{spec['color']}">{status}</text>
  <text x="38" y="{y + 42}" class="sans" font-size="12" fill="{t['muted']}">{detail}</text>
  {"".join(segs)}
  <text x="392" y="{y + 58}" text-anchor="end" class="mono" font-size="10" fill="{spec['color']}">XP +</text>
""")
    css = """
    @keyframes xpGlow {
      0%, 100% { opacity: 0.65; }
      50% { opacity: 1; }
    }
    .xpPulse1 { animation: xpGlow 2s ease-in-out infinite; }
    .xpPulse2 { animation: xpGlow 2s ease-in-out infinite 0.35s; }
    .xpPulse3 { animation: xpGlow 2s ease-in-out infinite 0.7s; }
    """
    body = f"""
  <rect x="1" y="1" width="428" height="222" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="24" y="36" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">CURRENTLY LEVELING UP</text>
  {"".join(blocks)}
"""
    return svg_wrap(430, 224, body, css)


def main() -> None:
    data = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))
    projects = data.get("featuredProjects", [])[:3]

    badges = [
        fetch_repo_badge(proj.get("repo", ""), proj.get("fallbackBadge", "Live project"))
        for proj in projects
    ]

    for mode, theme in THEMES.items():
        (ASSETS_DIR / f"banner-{mode}.svg").write_text(build_banner(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"highlights-{mode}.svg").write_text(build_highlights(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"leveling-up-{mode}.svg").write_text(build_leveling_up(data, theme), encoding="utf-8")

        for idx, (proj, badge) in enumerate(zip(projects, badges), start=1):
            (ASSETS_DIR / f"project-{idx}-{mode}.svg").write_text(
                build_project(proj, badge, idx, theme), encoding="utf-8"
            )

    print("Synced twilight animated SVGs:", dict(zip([p.get("name") for p in projects], badges)))


if __name__ == "__main__":
    main()