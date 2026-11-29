import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "community.json"
README_PATH = ROOT / "README.md"
REPO = "naheelalhaddad/naheelalhaddad"
MAX_ENTRIES = 5


def sanitize(text: str, max_len: int = 80) -> str:
    cleaned = re.sub(r"<[^>]*>", "", str(text or ""))
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"[|`\[\]\r\n\t]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[: max_len - 1].rstrip() + "…"
    return cleaned


def progress_bar(count: int, total: int, width: int = 14) -> str:
    if total <= 0:
        return "░" * width
    filled = round((count / total) * width)
    return "█" * filled + "░" * (width - filled)


def render_poll(poll: dict) -> str:
    options = poll.get("options", [])
    votes = poll.get("votes", {})
    counts = {opt["id"]: 0 for opt in options}
    for choice in votes.values():
        if choice in counts:
            counts[choice] += 1
    total = sum(counts.values())

    lines = [
        f"#### Quick Poll — {poll.get('question', 'Vote below')}",
        "",
        "| Option (click to vote) | Progress | Votes |",
        "| :--- | :--- | :---: |",
    ]
    for opt in options:
        oid = opt["id"]
        label = opt["label"]
        c = counts[oid]
        pct = round((c / total) * 100) if total > 0 else 0
        bar = progress_bar(c, total)
        vote_url = (
            f"https://github.com/{REPO}/issues/new"
            f"?title=poll:{oid}&body=Just+click+%22Create%22+below+to+cast+your+vote!"
        )
        lines.append(f"| [**{label}**]({vote_url}) | `{bar}` {pct}% | **{c}** |")

    lines.append("")
    lines.append(f"<sub>Total votes: **{total}** · Powered by GitHub Actions (1 vote per GitHub account)</sub>")
    return "\n".join(lines)


def render_guestbook(entries: list) -> str:
    sign_url = (
        f"https://github.com/{REPO}/issues/new"
        "?title=guestbook:Hello+Naheel!"
        "&body=Replace+the+message+after+guestbook:+in+the+title+above+(or+drop+a+mystery+book+or+coffee+rec)+and+click+Create."
    )
    lines = [
        "#### Visitor Guestbook",
        "",
        f"Want to say hi or drop a mystery book / coffee rec? [**Sign the Guestbook →**]({sign_url})",
        "",
    ]
    if not entries:
        lines.append("_No signatures yet — be the first to leave a note!_")
    else:
        lines.append("| Visitor | Note | Date |")
        lines.append("| :--- | :--- | :---: |")
        for item in entries[:MAX_ENTRIES]:
            user = sanitize(item.get("user", "guest"), 39)
            msg = sanitize(item.get("message", ""), 80)
            date = sanitize(item.get("date", ""), 20)
            lines.append(f"| [@{user}](https://github.com/{user}) | {msg} | `{date}` |")
    return "\n".join(lines)


def replace_section(content: str, tag: str, replacement: str) -> str:
    pattern = rf"(<!-- {tag}:START -->).*?(<!-- {tag}:END -->)"
    new_block = f"<!-- {tag}:START -->\n{replacement}\n<!-- {tag}:END -->"
    updated, count = re.subn(pattern, lambda _: new_block, content, flags=re.DOTALL)
    if count == 0:
        raise ValueError(f"Could not find <!-- {tag}:START --> markers in README.md")
    return updated


def process_issue(data: dict) -> None:
    title = os.getenv("ISSUE_TITLE", "").strip()
    body = os.getenv("ISSUE_BODY", "").strip()
    author = os.getenv("ISSUE_AUTHOR", "").strip()
    if not title or not author:
        return

    lower = title.lower()
    if lower.startswith("poll:"):
        choice = title.split(":", 1)[1].strip().lower()
        valid_ids = {opt["id"] for opt in data["poll"]["options"]}
        if choice in valid_ids:
            data["poll"]["votes"][author] = choice
    elif lower.startswith("guestbook:"):
        raw_msg = title.split(":", 1)[1].strip()
        if not raw_msg and body:
            raw_msg = body.splitlines()[0].strip()
        msg = sanitize(raw_msg, 80)
        if msg:
            today = datetime.now(timezone.utc).strftime("%b %d, %Y")
            entries = [e for e in data.get("guestbook", []) if e.get("user") != author]
            entries.insert(0, {"user": author, "message": msg, "date": today})
            data["guestbook"] = entries[:MAX_ENTRIES]


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    if "--init" not in sys.argv:
        process_issue(data)
        DATA_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    readme = README_PATH.read_text(encoding="utf-8")
    readme = replace_section(readme, "POLL", render_poll(data["poll"]))
    readme = replace_section(readme, "GUESTBOOK", render_guestbook(data.get("guestbook", [])))
    README_PATH.write_text(readme, encoding="utf-8")
    print("Community Corner rendered into README.md.")


if __name__ == "__main__":
    main()