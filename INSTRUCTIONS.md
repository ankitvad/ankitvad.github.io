# ankitvad.github.io

Personal site. Content lives in `content/`, templates in `templates/`,
`build.py` renders them into `index.html` (and, from Phase 3, `blog/`).
CaffeinePost v2 will take over `build.py`'s job; the layout is already
the one it expects.

## Layout

    caffeinepost.toml   settings CaffeinePost v2 will read (unused for now)
    content/            what you edit
      site.yaml           name, tagline, footer credits + quote, social links
      home.md             tagline under your name
      about.md            About panel, plain Markdown
      networks.yaml       Networks list
      contact.yaml        Contact intro + list
      panda.md            the panda panel
    templates/          Jinja templates (index.html, _footer.html)
    posts/              blog posts as Markdown (Phase 3)
    drafts/             unpublished posts, never built (Phase 3)
    static/img/         post images (Phase 3)
    fonts/              literata-*.woff2 (self-hosted)
    tokens.css          every color, font and size. Change the site here.
    dust.js             the background
    build.py            renders content -> HTML
    index.html          GENERATED. Don't edit by hand.
    blog/               blog pages (mock for now; regenerated in Phase 3)

## Files you must add from your old site (not in this bundle)

    bg.png
    favicon1.ico
    wwf_logo_evolution.jpg
    code-light-webfont.woff   code-light-webfont.ttf
    code-bold-webfont.woff    code-bold-webfont.ttf

All at the repo root, next to tokens.css.

## One-time setup

    pip3 install jinja2 markdown pyyaml

## Updating the site

1. Edit a file in `content/`. Examples:
   - change About text:            content/about.md
   - add/remove a network link:    content/networks.yaml
   - change the footer quote:      content/site.yaml -> footer.quote
   - credit CaffeinePost later:    content/site.yaml -> footer.credits
2. Rebuild:                        python3 build.py
3. Preview locally:                python3 -m http.server 8000
   then open http://localhost:8000/
4. Commit and push (see below). GitHub Pages serves the files as-is.

## Hosting on GitHub Pages

The repo name `ankitvad.github.io` is what makes GitHub serve it at the
root URL. Pages serves whatever is on the `main` branch, no build step.

First time (replacing the current site):

    cd ankitvad.github.io            # your existing clone
    git checkout -b redesign         # keep main untouched while you check
    # copy this bundle's files in, add the files listed above
    python3 build.py
    git add -A
    git commit -m "Redesign: content-driven home, tokens, new blog styling"
    git push -u origin redesign

Open the repo on GitHub -> Settings -> Pages -> set the branch to
`redesign` to preview it live at https://ankitvad.github.io, or just
review locally. When happy:

    git checkout main
    git merge redesign
    git push

Every later update is: edit content -> python3 build.py -> git commit -> git push.
The site refreshes within a minute or so.

## Changing the look

`tokens.css` is the only file with colors, fonts and sizes. Field colors
per section are at the top (`--home`, `--about`, ...). Background density
is the `data-count` attribute on the `<canvas id="dust">` tag in each
template; set `data-edges="0"` to turn off the constellation lines.
