#!/usr/bin/env python3
"""build.py — render the site from content/ and templates/.

    python3 build.py

This is a stand-in until CaffeinePost v2 takes over; it reads the same
files and writes the same outputs, so nothing changes on that day.
Needs: pip install jinja2 markdown pyyaml
"""
import re
import sys
from pathlib import Path

import markdown
import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

ROOT = Path(__file__).parent
CONTENT = ROOT / "content"
TEMPLATES = ROOT / "templates"

env = Environment(
    loader=FileSystemLoader(TEMPLATES),
    autoescape=select_autoescape(["html"]),
    trim_blocks=True,
    lstrip_blocks=True,
)
md = markdown.Markdown(extensions=["fenced_code", "smarty"])


def read_md(path: Path) -> dict:
    """Markdown file with optional YAML front matter -> {meta..., body, html}."""
    text = path.read_text(encoding="utf-8")
    meta, body = {}, text
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if m:
        meta = yaml.safe_load(m.group(1)) or {}
        body = m.group(2)
    md.reset()
    html = md.convert(body.strip())
    return {**meta, "body": Markup(re.sub(r"^<p>|</p>$", "", html.strip())), "html": Markup(html)}


def read_yaml(path: Path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def build_home():
    ctx = {
        "site": read_yaml(CONTENT / "site.yaml"),
        "home": read_md(CONTENT / "home.md"),
        "about": read_md(CONTENT / "about.md"),
        "networks": read_yaml(CONTENT / "networks.yaml"),
        "contact": read_yaml(CONTENT / "contact.yaml"),
        "panda": read_md(CONTENT / "panda.md"),
    }
    out = ROOT / "index.html"
    out.write_text(env.get_template("index.html").render(**ctx), encoding="utf-8")
    print("wrote", out.relative_to(ROOT))


def build_projects():
    ctx = {
        "site": read_yaml(CONTENT / "site.yaml"),
        "projects": read_yaml(CONTENT / "projects.yaml"),
    }
    out = ROOT / "blog" / "projects.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(env.get_template("projects.html").render(**ctx), encoding="utf-8")
    print("wrote", out.relative_to(ROOT))


if __name__ == "__main__":
    build_home()
    build_projects()
    # Phase 3 adds: build_blog() -> blog/blog.html and blog/<slug>.html from posts/*.md
    sys.exit(0)
