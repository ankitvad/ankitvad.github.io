# How to update and deploy this site

Content lives in `content/` and `posts/`. `build.py` renders it into
`index.html` and `blog/`. GitHub Pages serves the result as-is.
CaffeinePost v2 will replace `build.py`; the layout is already the one it expects.

## Layout

    caffeinepost.toml   settings CaffeinePost v2 will read
    content/            site text you edit
      site.yaml           name, tagline, footer credits + quote, social links
      home.md             tagline under your name
      about.md            About panel (Markdown)
      networks.yaml       Networks list
      contact.yaml        Contact intro + list
      panda.md            the panda panel
      projects.yaml       Projects page
    posts/              blog posts, one Markdown file each
    drafts/             unpublished posts; built only with --drafts, never pushed
    templates/          Jinja templates: index, blog, post, projects, _footer
    static/img/         post images
    fonts/              Literata (self-hosted)
    tokens.css          every color, font and size
    dust.js             the background
    build.py            renders everything
    index.html, blog/   GENERATED. Never edit by hand.

## One-time setup

    pip3 install jinja2 markdown pyyaml pygments

## Editing the site

    # change something in content/ or posts/, then:
    python3 build.py
    python3 -m http.server 8000        # open http://localhost:8000/
    git add -A && git commit -m "..." && git push

## Writing a post

Create `posts/YYYY-MM-DD-slug.md`:

    ---
    title: My Post Title
    date: 2026-09-10
    slug: mypost                      # becomes /blog/mypost.html
    description: One sentence shown on the index and in the RSS feed.
    tags: [python, tools]
    ---

    Body in Markdown. Paragraphs, **bold**, *italic*, [links](https://...).

    ## Sections
    An "## " heading gets the wave rule above it automatically.

    ```python
    code = "fenced blocks are highlighted; the language becomes the label"
    ```

    ![Alt text](/static/img/picture.png)
    *An italic line right after an image becomes its caption.*

Put images in `static/img/`. Reading time, prev/next, the year grouping,
tag filter, `feed.xml` and `recent-posts.json` are all generated.

Not ready to publish? Put the file in `drafts/` instead (or add `draft: true`
to the front matter). `python3 build.py --drafts` renders it locally;
a plain `python3 build.py` ignores it, and `drafts/` is git-ignored.

## Changing the look

`tokens.css` only. Section colors are at the top (`--home`, `--about`,
`--blog`...).

The background ("sand") is `dust.js`, configured by attributes on each
template's `<canvas id="dust">`:

    data-count="700"    number of specks
    data-shapes="1"     "0" disables gathering into shapes (posts use 0)
    data-idle="AV"      shape formed when idle: "AV", "panda", a letter, or ""

Hover blooms specks, click ripples them, press-and-drag stirs them.
Home forms the section's letter on each panel change; the blog index forms
a post's first letter on hover. From JS: `window.dust.form("X")`,
`window.dust.release()`, `window.dust.ripple(x, y)`.

## Deploying

The repo name `ankitvad.github.io` makes GitHub serve `master` at the root
URL with no build step. Work on a branch, preview, merge:

    git checkout redesign
    # ... edit, python3 build.py, commit, push ...
    # Preview live: GitHub -> Settings -> Pages -> Branch: redesign
    git checkout master && git merge redesign && git push
    # then set Pages back to master

## When CaffeinePost v2 arrives

Add it to the footer credits in `content/site.yaml`:

    footer:
      credits:
        - label: GitHub Pages
          url: https://pages.github.com/
          verb: Hosted on
        - label: CaffeinePost
          url: https://github.com/ankitvad/caffeinepost
          verb: written with

and rebuild. `build.py` can then be deleted.
