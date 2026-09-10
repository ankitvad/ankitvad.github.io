#!/usr/bin/env python3
"""build.py — render the site from content/, posts/ and templates/.

    python3 build.py            # build everything
    python3 build.py --drafts   # also build drafts/ (local preview only)

Outputs: index.html, blog/blog.html, blog/<slug>.html, blog/projects.html,
blog/feed.xml, blog/recent-posts.json

This is a stand-in until CaffeinePost v2 takes over; it reads the same
files and writes the same outputs, so nothing changes on that day.
Needs: pip install jinja2 markdown pyyaml pygments
"""
import html
import json
import re
import sys
from datetime import date, datetime, timezone
from email.utils import format_datetime
from pathlib import Path

import markdown
import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.util import ClassNotFound

ROOT = Path(__file__).parent
CONTENT = ROOT / "content"
POSTS = ROOT / "posts"
DRAFTS = ROOT / "drafts"
TEMPLATES = ROOT / "templates"
BLOG_OUT = ROOT / "blog"
DATE_FMT = "%d/%m/%Y"
WAVE_RULE = ('<svg class="wave-rule" viewBox="0 0 110 26" aria-hidden="true">'
             '<path d="M 4 13 C 18 -2, 32 -2, 46 13 C 60 28, 74 28, 88 13 C 95 5, 102 5, 106 13"/></svg>')

env = Environment(
    loader=FileSystemLoader(TEMPLATES),
    autoescape=select_autoescape(["html"]),
    trim_blocks=True,
    lstrip_blocks=True,
)
md = markdown.Markdown(extensions=["fenced_code", "smarty", "tables"])
formatter = HtmlFormatter(nowrap=True)


# ---------- readers ----------

def split_front_matter(text: str):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        return {}, text
    return (yaml.safe_load(m.group(1)) or {}), m.group(2)


def render_md(body: str) -> str:
    md.reset()
    return md.convert(body.strip())


def read_md(path: Path) -> dict:
    """Markdown file with optional YAML front matter -> {meta..., body, html}."""
    meta, body = split_front_matter(path.read_text(encoding="utf-8"))
    out = render_md(body)
    return {**meta, "body": Markup(re.sub(r"^<p>|</p>$", "", out.strip())), "html": Markup(out)}


def read_yaml(path: Path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


# ---------- post processing ----------

def highlight_code(html_text: str) -> str:
    """<pre><code class="language-x">...</code></pre> -> Pygments spans + data-lang label."""
    def repl(m):
        lang = m.group(1) or ""
        code = html.unescape(m.group(2))
        try:
            lexer = get_lexer_by_name(lang) if lang else None
        except ClassNotFound:
            lexer = None
        body = highlight(code, lexer, formatter).rstrip("\n") if lexer else html.escape(code)
        label = f' data-lang="{html.escape(lang)}"' if lang else ""
        return f"<pre{label}><code>{body}</code></pre>"
    return re.sub(r'<pre><code(?: class="language-([\w+-]+)")?>(.*?)</code></pre>', repl, html_text, flags=re.S)


def figures(html_text: str) -> str:
    """An image paragraph followed by an italic paragraph becomes a captioned figure."""
    pat = re.compile(r"<p>(<img [^>]+>)\s*(?:</p>\s*<p>)?<em>(.*?)</em></p>", re.S)
    html_text = pat.sub(r"<figure>\1<figcaption>\2</figcaption></figure>", html_text)
    return re.sub(r"<p>(<img [^>]+>)</p>", r"<figure>\1</figure>", html_text)


def wave_rules(html_text: str) -> str:
    """The AV wave sits above every h2."""
    return html_text.replace("<h2>", WAVE_RULE + "<h2>")


def reading_minutes(text: str) -> int:
    words = len(re.findall(r"\w+", text))
    return max(1, round(words / 200))


def load_posts(include_drafts=False):
    files = sorted(POSTS.glob("*.md"))
    if include_drafts:
        files += sorted(DRAFTS.glob("*.md"))
    posts = []
    for f in files:
        meta, body = split_front_matter(f.read_text(encoding="utf-8"))
        if meta.get("draft") and not include_drafts:
            continue
        d = meta.get("date")
        if isinstance(d, str):
            d = date.fromisoformat(d)
        slug = meta.get("slug") or re.sub(r"^\d{4}-\d{2}-\d{2}-", "", f.stem)
        out = wave_rules(figures(highlight_code(render_md(body))))
        posts.append({
            "title": meta.get("title", slug),
            "date": d,
            "date_str": d.strftime(DATE_FMT),
            "slug": slug,
            "url": f"/blog/{slug}.html",
            "description": meta.get("description", ""),
            "tags": meta.get("tags") or [],
            "html": Markup(out),
            "minutes": reading_minutes(body),
            "draft": bool(meta.get("draft")),
            "source": f,
        })
    posts.sort(key=lambda p: p["date"], reverse=True)   # newest first
    for i, p in enumerate(posts):
        p["next"] = posts[i - 1] if i > 0 else None               # newer
        p["prev"] = posts[i + 1] if i + 1 < len(posts) else None  # older
    return posts


# ---------- builders ----------

def write(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    print("wrote", path.relative_to(ROOT))


def build_home(site):
    ctx = {
        "site": site,
        "home": read_md(CONTENT / "home.md"),
        "about": read_md(CONTENT / "about.md"),
        "networks": read_yaml(CONTENT / "networks.yaml"),
        "contact": read_yaml(CONTENT / "contact.yaml"),
        "panda": read_md(CONTENT / "panda.md"),
    }
    write(ROOT / "index.html", env.get_template("index.html").render(**ctx))


def build_projects(site):
    ctx = {"site": site, "projects": read_yaml(CONTENT / "projects.yaml")}
    write(BLOG_OUT / "projects.html", env.get_template("projects.html").render(**ctx))


def build_blog(site, posts):
    tpl = env.get_template("post.html")
    for p in posts:
        write(BLOG_OUT / f"{p['slug']}.html", tpl.render(site=site, post=p))

    years = {}
    for p in posts:
        years.setdefault(p["date"].year, []).append(p)
    years = sorted(years.items(), reverse=True)
    tags = sorted({t for p in posts for t in p["tags"]})
    write(BLOG_OUT / "blog.html", env.get_template("blog.html").render(site=site, years=years, tags=tags))

    # small JSON the home page (or anything else) can read
    recent = [{"title": p["title"], "url": p["url"], "date": p["date"].isoformat(),
               "description": p["description"], "tags": p["tags"]} for p in posts[:5]]
    write(BLOG_OUT / "recent-posts.json", json.dumps(recent, indent=2))

    # RSS 2.0
    items = []
    for p in posts:
        pub = format_datetime(datetime(p["date"].year, p["date"].month, p["date"].day, tzinfo=timezone.utc))
        items.append(
            "  <item>\n"
            f"    <title>{html.escape(p['title'])}</title>\n"
            f"    <link>{site['url']}{p['url']}</link>\n"
            f"    <guid>{site['url']}{p['url']}</guid>\n"
            f"    <pubDate>{pub}</pubDate>\n"
            f"    <description>{html.escape(p['description'])}</description>\n"
            "  </item>"
        )
    feed = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0"><channel>\n'
        f"  <title>{html.escape(site['name'])}</title>\n"
        f"  <link>{site['url']}/blog/blog.html</link>\n"
        f"  <description>{html.escape(site['tagline'])}</description>\n"
        + "\n".join(items) + "\n</channel></rss>\n"
    )
    write(BLOG_OUT / "feed.xml", feed)


if __name__ == "__main__":
    include_drafts = "--drafts" in sys.argv
    site = read_yaml(CONTENT / "site.yaml")
    posts = load_posts(include_drafts)
    build_home(site)
    build_projects(site)
    build_blog(site, posts)
    print(f"{len(posts)} posts")
