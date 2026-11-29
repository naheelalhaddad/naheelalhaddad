import html
import json
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFILE_PATH = ROOT / "profile.json"
ASSETS_DIR = ROOT / "assets"
ASSETS_DIR.mkdir(exist_ok=True)


THEMES = {
    "dark": {
        "bg": "#161B22",
        "sub_bg": "#21262D",
        "border": "#30363D",
        "text": "#F0F6FC",
        "muted": "#8B949E",
        "accent": "#E08E45",
        "accent_bg": "#2B2118",
        "live": "#3FB950",
    },
    "light": {
        "bg": "#F6F8FA",
        "sub_bg": "#EAECEF",
        "border": "#D0D7DE",
        "text": "#1F2328",
        "muted": "#57606A",
        "accent": "#C26D23",
        "accent_bg": "#FBF0E6",
        "live": "#1A7F37",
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


def strip_prefix(text: str, prefixes: tuple[str, ...]) -> str:
    lower = text.lower()
    for prefix in prefixes:
        if lower.startswith(prefix):
            return text[len(prefix) :].strip()
    return text


def svg_wrap(w: int, h: int, body: str, extra_css: str = "") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" fill="none">
  <style>
    .sans {{ font-family: {FONT_SANS}; }}
    .mono {{ font-family: {FONT_MONO}; }}
    {extra_css}
  </style>
  {body}
</svg>
"""


def build_banner(data: dict, t: dict) -> str:
    ann = data.get("announcement", {})
    text = esc(ann.get("text", "Open to opportunities"))
    cta = esc(ann.get("ctaLabel", "Let's connect"))
    css = """
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.75; }
      70% { transform: scale(2.2); opacity: 0; }
      100% { transform: scale(2.2); opacity: 0; }
    }
    .ping { transform-origin: 28px 28px; animation: pulse 2.2s ease-out infinite; }
    """
    body = f"""
  <rect x="1" y="1" width="968" height="54" rx="16" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <circle cx="28" cy="28" r="5" fill="{t['live']}" class="ping"/>
  <circle cx="28" cy="28" r="4.5" fill="{t['live']}"/>
  <text x="46" y="33" class="sans" font-size="14" font-weight="500" fill="{t['text']}">{text}</text>
  <rect x="816" y="13" width="138" height="30" rx="15" fill="{t['accent_bg']}" stroke="{t['accent']}" stroke-opacity="0.4"/>
  <text x="885" y="32.5" text-anchor="middle" class="sans" font-size="12.5" font-weight="600" fill="{t['accent']}">{cta} →</text>
"""
    return svg_wrap(970, 56, body, css)


def build_identity(data: dict, t: dict) -> str:
    ident = data.get("identity", {})
    city = data.get("location", {}).get("city", "Amman")
    name = esc(ident.get("name", "Naheel Al-Haddad"))
    role = esc(ident.get("role", "Data Science & AI · UI/UX & Calligraphy"))
    bio_lines = wrap_lines(ident.get("bio", ""), width=60, max_lines=2)

    pills = ["Python", "Data Science & AI", "Web Dev", "UI/UX & Calligraphy"]
    pill_svg = []
    x = 28
    for p in pills:
        pw = len(p) * 7.2 + 22
        pill_svg.append(
            f'<rect x="{x:.0f}" y="172" width="{pw:.0f}" height="24" rx="12" fill="{t["sub_bg"]}" stroke="{t["border"]}"/>'
            f'<text x="{x + pw/2:.1f}" y="188" text-anchor="middle" class="mono" font-size="11" fill="{t["muted"]}">{esc(p)}</text>'
        )
        x += pw + 8

    bio_svg = "".join(
        f'<text x="28" y="{134 + i * 21}" class="sans" font-size="14" fill="{t["muted"]}">{esc(line)}</text>'
        for i, line in enumerate(bio_lines)
    )
    body = f"""
  <rect x="1" y="1" width="588" height="218" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="28" y="36" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['accent']}">PORTFOLIO · {esc(city.upper())}, JO</text>
  <text x="28" y="76" class="sans" font-size="30" font-weight="700" fill="{t['text']}">{name}</text>
  <text x="28" y="102" class="sans" font-size="14" font-weight="600" fill="{t['accent']}">{role}</text>
  {bio_svg}
  {"".join(pill_svg)}
"""
    return svg_wrap(590, 220, body)


def build_status_placeholder(data: dict, t: dict) -> str:
    city = esc(data.get("location", {}).get("city", "Amman"))
    css = """
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.75; }
      70% { transform: scale(2.2); opacity: 0; }
      100% { transform: scale(2.2); opacity: 0; }
    }
    .ping { transform-origin: 34px 33px; animation: pulse 2.2s ease-out infinite; }
    """
    body = f"""
  <rect x="1" y="1" width="378" height="218" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <circle cx="34" cy="33" r="4.5" fill="{t['live']}" class="ping"/>
  <circle cx="34" cy="33" r="4" fill="{t['live']}"/>
  <text x="48" y="37" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">LIVE · {city.upper()}</text>
  <text x="28" y="84" class="sans" font-size="30" font-weight="700" fill="{t['text']}">UTC+3</text>
  <text x="28" y="108" class="sans" font-size="13.5" fill="{t['muted']}">Connecting live weather in Phase 3</text>
  <line x1="28" y1="130" x2="352" y2="130" stroke="{t['border']}"/>
  <text x="28" y="158" class="sans" font-size="13.5" font-weight="600" fill="{t['accent']}">☕ Coffee Status</text>
  <text x="150" y="158" class="sans" font-size="13.5" fill="{t['text']}">Syncing via Worker</text>
  <text x="28" y="188" class="sans" font-size="13.5" font-weight="600" fill="{t['muted']}">👀 Profile Views</text>
  <text x="150" y="188" class="mono" font-size="13" fill="{t['text']}">Live in Phase 3</text>
"""
    return svg_wrap(380, 220, body, css)


def build_project(proj: dict, t: dict) -> str:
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
            f'<rect x="{x:.0f}" y="136" width="{tw:.0f}" height="22" rx="11" fill="{t["sub_bg"]}" stroke="{t["border"]}"/>'
            f'<text x="{x + tw/2:.1f}" y="150.5" text-anchor="middle" class="mono" font-size="10.5" fill="{t["muted"]}">{esc(tag)}</text>'
        )
        x += tw + 6

    lines_svg = "".join(
        f'<text x="24" y="{94 + i * 19}" class="sans" font-size="13" fill="{t["muted"]}">{esc(line)}</text>'
        for i, line in enumerate(tagline_lines)
    )
    body = f"""
  <rect x="1" y="1" width="313" height="203" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="24" y="34" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="{t['accent']}">FEATURED</text>
  <text x="291" y="35" text-anchor="end" class="sans" font-size="15" font-weight="600" fill="{t['muted']}">↗</text>
  <text x="24" y="66" class="sans" font-size="18.5" font-weight="700" fill="{t['text']}">{name}</text>
  {lines_svg}
  {"".join(tag_svg)}
  <line x1="24" y1="172" x2="291" y2="172" stroke="{t['border']}"/>
  <text x="24" y="190" class="mono" font-size="11" fill="{t['muted']}">{repo_short}</text>
  <text x="291" y="190" text-anchor="end" class="mono" font-size="10.5" fill="{t['accent']}">Auto-sync · Ph 4</text>
"""
    return svg_wrap(315, 205, body)


def build_highlights(data: dict, t: dict) -> str:
    items = data.get("highlights", [])[:2]
    blocks = []
    for idx, item in enumerate(items):
        y = 56 + idx * 78
        org = esc(item.get("org", ""))
        role = esc(item.get("role", ""))
        detail = esc(wrap_lines(item.get("detail", ""), width=60, max_lines=1)[0])
        blocks.append(f"""
  <rect x="28" y="{y}" width="3.5" height="58" rx="2" fill="{t['accent']}"/>
  <text x="44" y="{y + 15}" class="sans" font-size="15.5" font-weight="700" fill="{t['text']}">{org}</text>
  <text x="44" y="{y + 35}" class="sans" font-size="13" font-weight="600" fill="{t['accent']}">{role}</text>
  <text x="44" y="{y + 54}" class="sans" font-size="12.5" fill="{t['muted']}">{detail}</text>
""")
    body = f"""
  <rect x="1" y="1" width="538" height="218" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="28" y="36" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">HIGHLIGHTS &amp; LEADERSHIP</text>
  {"".join(blocks)}
"""
    return svg_wrap(540, 220, body)


def build_leveling_up(data: dict, t: dict) -> str:
    items = data.get("levelingUp", [])[:2]
    blocks = []
    for idx, item in enumerate(items):
        y = 54 + idx * 76
        title = esc(wrap_lines(item.get("title", ""), width=30, max_lines=1)[0])
        status = esc(item.get("status", "Active"))
        detail = esc(wrap_lines(item.get("detail", ""), width=44, max_lines=1)[0])
        sw = max(len(status) * 6.8 + 18, 68)
        sx = 406 - sw - 12
        blocks.append(f"""
  <rect x="24" y="{y}" width="382" height="64" rx="12" fill="{t['sub_bg']}" stroke="{t['border']}"/>
  <text x="38" y="{y + 25}" class="sans" font-size="14" font-weight="700" fill="{t['text']}">{title}</text>
  <rect x="{sx:.0f}" y="{y + 10}" width="{sw:.0f}" height="21" rx="10.5" fill="{t['accent_bg']}" stroke="{t['accent']}" stroke-opacity="0.4"/>
  <text x="{sx + sw/2:.1f}" y="{y + 24}" text-anchor="middle" class="mono" font-size="10.5" font-weight="600" fill="{t['accent']}">{status}</text>
  <text x="38" y="{y + 48}" class="sans" font-size="12.5" fill="{t['muted']}">{detail}</text>
""")
    body = f"""
  <rect x="1" y="1" width="428" height="218" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="24" y="36" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">CURRENTLY LEVELING UP</text>
  {"".join(blocks)}
"""
    return svg_wrap(430, 220, body)


def build_off_clock(data: dict, t: dict) -> str:
    off = data.get("offTheClock", {})
    reading = strip_prefix(off.get("reading", ""), ("currently reading:", "reading:"))
    music = strip_prefix(off.get("music", ""), ("study vibe:", "music:", "now playing:"))
    craft = off.get("craft", "")

    cols = [
        ("READING", wrap_lines(reading, width=36, max_lines=2), 28),
        ("MUSIC VIBE", wrap_lines(music, width=36, max_lines=2), 352),
        ("VISUAL CRAFT", wrap_lines(craft, width=36, max_lines=2), 676),
    ]
    cols_svg = []
    for label, lines, x in cols:
        cols_svg.append(
            f'<text x="{x}" y="60" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="{t["accent"]}">{label}</text>'
        )
        for i, line in enumerate(lines):
            cols_svg.append(
                f'<text x="{x}" y="{83 + i * 20}" class="sans" font-size="13.5" fill="{t["text"]}">{esc(line)}</text>'
            )

    body = f"""
  <rect x="1" y="1" width="968" height="133" rx="18" fill="{t['bg']}" stroke="{t['border']}" stroke-width="1.5"/>
  <text x="28" y="32" class="mono" font-size="11" font-weight="600" letter-spacing="1.2" fill="{t['muted']}">OFF THE CLOCK</text>
  <line x1="332" y1="48" x2="332" y2="112" stroke="{t['border']}"/>
  <line x1="656" y1="48" x2="656" y2="112" stroke="{t['border']}"/>
  {"".join(cols_svg)}
"""
    return svg_wrap(970, 135, body)


def main() -> None:
    data = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))
    projects = data.get("featuredProjects", [])[:3]

    for mode, theme in THEMES.items():
        (ASSETS_DIR / f"banner-{mode}.svg").write_text(build_banner(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"identity-{mode}.svg").write_text(build_identity(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"status-{mode}.svg").write_text(build_status_placeholder(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"highlights-{mode}.svg").write_text(build_highlights(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"leveling-up-{mode}.svg").write_text(build_leveling_up(data, theme), encoding="utf-8")
        (ASSETS_DIR / f"off-clock-{mode}.svg").write_text(build_off_clock(data, theme), encoding="utf-8")

        for idx, proj in enumerate(projects, start=1):
            (ASSETS_DIR / f"project-{idx}-{mode}.svg").write_text(
                build_project(proj, theme), encoding="utf-8"
            )

    print("Generated dark and light Bento SVG assets in assets/.")


if __name__ == "__main__":
    main()