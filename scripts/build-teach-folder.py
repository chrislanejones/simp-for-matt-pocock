#!/usr/bin/env python3
"""Rebuild the ASCII /teach and about folders in index.html.

Usage: python3 scripts/build-teach-folder.py

Edit TRACKS below when a track or lesson is added (newest track first), run
scripts/make-audio.sh for the new lesson, then run this. It rewrites
everything between <!-- folders:start --> and <!-- folders:end -->:
- /teach lists PER_PAGE tracks per page, with a pager when there's more than one page
- every lesson with an MP3 gets a [ >  m:ss ] listen button (duration from ffprobe)
- shorter pages are padded with blank rows so the folder never changes height
- the about folder's counts come from TRACKS
"""
import datetime
import html
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INNER = 62          # visible characters between "|  " and the closing "|"
PER_PAGE = 4

TRACKS = [
    ("UI Components", "ui-components", [
        ("Large to small: where a component comes from", "0001-large-to-small"),
        ("One source of truth, and where it lives", "0002-one-source-of-truth"),
        ("Variants: one component, many looks", "0003-variants"),
    ], [("UI component map", "component-map")]),
    ("Page Memory", "page-memory", [
        ("Pages that remember", "0001-pages-that-remember"),
        ("A player that survives the click", "0002-a-player-that-survives-the-click"),
    ], [("Page memory with sessionStorage", "session-cache")]),
    ("ADR Best Use Cases", "adr-best-use-cases", [
        ("When an ADR earns its place", "0001-when-an-adr-earns-its-place"),
    ], [("ADR or PR?", "adr-or-pr")]),
    ("Engine in a Worker", "engine-in-worker", [
        ("What crosses the line?", "0001-what-crosses-the-line"),
    ], [("Crossing the worker boundary", "boundary-crossing")]),
    ("AI Guardrails", "ai-guardrails", [
        ("The lethal trifecta", "0001-lethal-trifecta"),
    ], [("Guardrail mechanics", "guardrail-mechanics")]),
]


def esc(s):
    return html.escape(s, quote=True)


def row(visible_len, markup):
    """One folder row: '|  ' + markup padded to INNER visible chars + '|'."""
    assert visible_len <= INNER, (visible_len, markup)
    return "|  " + markup + " " * (INNER - visible_len) + "|"


def text_row(s):
    return row(len(s), esc(s))


def blank():
    return row(0, "")


def duration(mp3):
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "csv=p=0", mp3], capture_output=True, text=True, check=True).stdout
        return round(float(out.strip()))
    except (subprocess.CalledProcessError, ValueError, FileNotFoundError):
        return None


def mmss(sec):
    return f"{sec // 60}:{sec % 60:02d}"


def lesson_row(track, slug, title, base):
    href = f"learn/{slug}/lessons/{base}.html"
    mp3 = f"learn/{slug}/audio/{base}.mp3"
    sec = duration(os.path.join(ROOT, mp3))
    link = f'<a href="{href}">{esc(title)}</a>'
    if sec is None:
        return row(len(title), link)
    t = mmss(sec)
    label = f"[ >  {t} ]" if len(t) == 4 else f"[ > {t} ]"   # always 11 characters
    # Listen button sits at the right edge, 2 spaces in from the border.
    gap = INNER - 2 - len(title) - len(label)
    assert gap >= 2, f"title too long for a listen button: {title}"
    spoken = f"{sec // 60} minutes {sec % 60} seconds"
    btn = (f'<button type="button" class="listen" data-src="{mp3}" data-title="{esc(title)}" '
           f'data-track="{esc(track)}" data-time="{mmss(sec)}" '
           f'aria-label="Listen to {esc(title)}, {spoken}">{esc(label)}</button>')
    return row(len(title) + gap + len(label), link + " " * gap + btn)


def track_rows(name, slug, lessons, refs):
    """Track name with its reference sheet on the same row, then one row per lesson."""
    title, base = refs[0]
    label = "[ reference ]"
    gap = INNER - 2 - len(name) - len(label)
    ref = (f'<a class="ref" href="learn/{slug}/reference/{base}.html" '
           f'aria-label="Reference: {esc(title)}" title="Reference: {esc(title)}">{label}</a>')
    rows = [row(len(name) + gap + len(label), esc(name) + " " * gap + ref)]
    for t, b in lessons:
        rows.append(lesson_row(name, slug, t, b))
    for t, b in refs[1:]:
        t = f"Reference: {t}"
        rows.append(row(len(t), f'<a class="reference" href="learn/{slug}/reference/{b}.html">{esc(t)}</a>'))
    rows.append(blank())
    return rows


def teach_folder():
    pages = [TRACKS[i:i + PER_PAGE] for i in range(0, len(TRACKS), PER_PAGE)]
    page_rows = [[r for t in p for r in track_rows(*t)] for p in pages]
    tallest = max(len(r) for r in page_rows)
    head = [
        "   ______________",
        ' _/ <h1 id="teach-heading">/teach</h1>       \\_______________________________________________',
        "/                                                                |",
        row(17, '<button type="button" class="search-open" data-search-open aria-label="Search the site (Ctrl+K)">[ ctrl+k ] search</button>'),
        blank(),
    ]
    text = "\n".join(head) + "\n"
    for n, rows in enumerate(page_rows, 1):
        filler = tallest - len(rows) if len(pages) > 1 else 0
        on = " on" if n == 1 else ""
        # Each page's rows (and their newlines) sit inside the span, so a hidden page takes no
        # lines. Without JavaScript every page shows; with it, only the .on page does.
        pad = f'<span class="filler">' + (blank() + "\n") * filler + "</span>" if filler else ""
        text += f'<span class="teach-page{on}" data-page="{n}">' + "\n".join(rows) + "\n" + pad + "</span>"
    bottom = "|" + "_" * 64 + "|"
    if len(pages) > 1:
        # The pager is drawn into the bottom border. Without JavaScript the plain border shows.
        prev, nxt = "[ < prev ]", "[ next > ]"
        mid = f" page 1 of {len(pages)} "
        gap = 64 - 4 - len(prev) - len(nxt) - len(mid)
        left, right = gap // 2, gap - gap // 2
        pager = ("|__" + f'<button type="button" class="pg-prev" aria-label="Previous page of tracks" disabled>{esc(prev)}</button>'
                 + "_" * left + f'<span class="pg-num" aria-live="polite">{mid}</span>' + "_" * right
                 + f'<button type="button" class="pg-next" aria-label="Next page of tracks">{esc(nxt)}</button>' + "__|")
        text += f'<span class="pager">{pager}</span><span class="plain-bottom">{bottom}</span>'
    else:
        text += bottom
    return '<div class="folder" data-pages="%d">' % len(pages) + text + "</div>"


def about_folder():
    tracks = len(TRACKS)
    lessons = sum(len(t[2]) for t in TRACKS)
    refs = sum(len(t[3]) for t in TRACKS)
    today = datetime.date.today().strftime("%m-%d-%Y")
    def pair(a, an, b, bv):
        left = f"{a} {'.' * (15 - len(a) - 1)} {an}"
        return f"{left:<25}{b} {'.' * (13 - len(b) - 1)} {bv}"
    src = "github.com/chrislanejones/simp-for-matt-pocock"
    lines = [
        "   ______________",
        ' _/ <h2 id="about-heading">about</h2>        \\_______________________________________________',
        "/                                                                |",
        blank(),
        text_row("Short lessons on things I'm learning. Each one has a quiz"),
        text_row("or a demo, a printable reference sheet, and an audio"),
        text_row("version you can play right here."),
        blank(),
        text_row(pair("tracks", tracks, "updated", today)),
        text_row(pair("lessons", lessons, "search", "ctrl+k or /")),
        text_row(pair("references", refs, "audio", "Emma, en-US")),
        blank(),
        row(len("source  " + src), f'source  <a href="https://{src}">{src}</a>'),
        "|________________________________________________________________|",
    ]
    return '<div class="folder info">' + "\n".join(lines) + "</div>"


def main():
    path = os.path.join(ROOT, "index.html")
    page = open(path, encoding="utf-8").read()
    block = (
        "<!-- folders:start (generated by scripts/build-teach-folder.py) -->\n"
        '    <div class="side">\n'
        '    <nav aria-labelledby="teach-heading">\n      ' + teach_folder() + "\n    </nav>\n"
        '    <aside class="info-wrap" aria-labelledby="about-heading">\n      ' + about_folder() + "\n    </aside>\n"
        "    </div>\n    <!-- folders:end -->"
    )
    new, n = re.subn(r"<!-- folders:start.*?<!-- folders:end -->", lambda m: block, page, flags=re.S)
    if n != 1:
        raise SystemExit("index.html needs one <!-- folders:start --> ... <!-- folders:end --> block")
    open(path, "w", encoding="utf-8").write(new)
    print("index.html folders rebuilt:", len(TRACKS), "tracks")


if __name__ == "__main__":
    main()
