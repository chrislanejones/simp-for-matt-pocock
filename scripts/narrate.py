#!/usr/bin/env python3
"""Turn a lesson page into a narration script for text-to-speech.

Usage: python3 scripts/narrate.py <lesson.html> [out.txt]

Reads the masthead and <main>, and writes plain sentences:
- headings, paragraphs, callouts and list items are read as written
- tables are read row by row, "first cell. header: cell. header: cell."
- code blocks become one line pointing to the page
- quizzes read each question and its choices, then pause for the learner
- interactive demos are skipped with a pointer to the page
The audio is made from this text by ~/repo/smart-voice/speak.
"""
import html
import re
import sys
from html.parser import HTMLParser

SKIP_TAGS = {"script", "style", "noscript", "nav", "textarea", "label", "button", "svg", "header", "footer"}
MONTHS = "January February March April May June July August September October November December".split()
BLOCK_TAGS = {"p", "h1", "h2", "h3", "li", "caption", "summary", "figcaption", "dt", "dd"}


class Node:
    def __init__(self, tag, attrs, parent=None):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs), parent, []

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def text(self):
        out = []
        for k in self.kids:
            out.append(k if isinstance(k, str) else ("" if k.tag in SKIP_TAGS else k.text()))
        return "".join(out)

    def find_all(self, pred):
        for k in self.kids:
            if isinstance(k, Node):
                if pred(k):
                    yield k
                yield from k.find_all(pred)


class Tree(HTMLParser):
    VOID = {"meta", "link", "br", "img", "input", "hr", "source"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node("root", [])

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.kids.append(node)
        if tag == "br":
            self.cur.kids.append(" ")
        if tag not in self.VOID:
            self.cur = node

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.kids.append(data)


def spoken(s):
    """Clean text so it reads well aloud."""
    s = html.unescape(s)
    s = re.sub(r"\b(\d{2})-(\d{2})-(\d{4})\b",
               lambda m: f"{MONTHS[int(m.group(1)) - 1]} {int(m.group(2))}, {m.group(3)}"
               if 1 <= int(m.group(1)) <= 12 else m.group(0), s)
    s = re.sub(r"\b(at )?commit [0-9a-f]{7}\b,?\s*", "", s)
    s = re.sub(r"\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7}\b", "", s)  # short commit hashes
    s = re.sub(r"<\s*/?\s*([A-Za-z][\w.]*)[^<>]*?/?\s*>", r"\1", s)  # <Button /> -> Button
    s = re.sub(r"(?<![\w-])--([a-z][a-z0-9-]*)", lambda m: m.group(1).replace("-", " "), s)
    s = re.sub(r"#([0-9a-fA-F]{6})\b", lambda m: "hex " + " ".join(m.group(1).upper()), s)
    s = re.sub(r"\.(tsx|ts|jsx|js|css|md|html)\b", r" dot \1", s)
    s = re.sub(r"(?<=[\w)>])/(?=[\w(<])", " slash ", s)   # components/ui -> components slash ui
    s = re.sub(r"(?<=[\w)])/(?=[\s.,;:)]|$)", " folder", s)  # ui/ -> ui folder
    for a, b in [("→", " goes to "), ("->", " goes to "), ("×", " times "), ("·", ","), ("…", ""),
                 ("—", ", "), ("–", " to "), ("=>", " gives "), ("===", " equals "), ("&&", " and "),
                 ("`", ""), ("~", "about "), ("“", '"'), ("”", '"'), ("’", "'"), ("e.g.", "for example"), ("i.e.", "that is")]:
        s = s.replace(a, b)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([,.;:?!])(?=\s|$)", r"\1", s)
    s = re.sub(r",\s*,", ",", s)
    return s


def sentence(s):
    s = spoken(s)
    if s and s[-1] not in ".?!:\"'":
        s += "."
    return s


def read_table(t, out):
    cap = next(t.find_all(lambda n: n.tag == "caption"), None)
    if cap:
        out.append(sentence(cap.text()))
    heads = [spoken(th.text()) for th in t.find_all(lambda n: n.tag == "th" and n.parent and n.parent.parent and n.parent.parent.tag == "thead")]
    body = next(t.find_all(lambda n: n.tag == "tbody"), t)
    for tr in body.find_all(lambda n: n.tag == "tr"):
        cells = [spoken(c.text()) for c in tr.kids if isinstance(c, Node) and c.tag in ("td", "th")]
        if not cells:
            continue
        parts = [cells[0]]
        for i, c in enumerate(cells[1:], 1):
            h = heads[i] if i < len(heads) else ""
            parts.append(f"{h}: {c}" if h else c)
        line = ""
        for p in (p for p in parts if p):
            line += ("" if not line else (" " if line[-1] in "?!:" else ". ")) + p.rstrip(".")
        out.append(sentence(line))


def read_quiz(q, out):
    options = [o.strip() for o in (q.attrs.get("data-options") or "").split("|") if o.strip()]
    items = list(q.find_all(lambda n: "q" in n.cls()))
    out.append(f"Quiz time. {len(items)} question{'s' if len(items) != 1 else ''}. "
               f"The choices are: {', '.join(spoken(o) for o in options[:-1])}, or {spoken(options[-1])}." if len(options) > 1 else "Quiz time.")
    for i, item in enumerate(items, 1):
        stem = next(item.find_all(lambda n: "stem" in n.cls()), None)
        if stem:
            out.append(f"Question {i}. " + sentence(stem.text()))
    out.append("Pause here, and answer on the page. Write your reason first, then pick.")


def walk(node, out):
    for k in node.kids:
        if isinstance(k, str):
            continue
        c = k.cls()
        if k.tag in SKIP_TAGS or "score" in c or "feedback" in c:
            continue
        if any(x in c for x in ("layers-demo", "demo", "exercise", "sim")) or (k.attrs.get("id") or "").endswith("-demo"):
            out.append("The page has an interactive demo here. Try it when you're reading along.")
            continue
        if "quiz" in c:
            read_quiz(k, out)
            continue
        if k.tag == "pre":
            out.append("The code for this part is on the page.")
            continue
        if k.tag == "table":
            read_table(k, out)
            continue
        if "callout" in c or "primary-source" in c:
            label = next(k.find_all(lambda n: "label" in n.cls()), None)
            lead = spoken(label.text()) if label else ""
            rest = spoken(k.text())
            if lead and rest.startswith(lead):
                rest = rest[len(lead):].strip()
            out.append(sentence(f"{lead}. {rest}" if lead else rest))
            continue
        if k.tag in ("h2", "h3"):
            out.append("")
            out.append(sentence(re.sub(r"^\d+\.\s*", "", k.text())))
            continue
        if k.tag in BLOCK_TAGS:
            t = sentence(k.text())
            if t:
                out.append(t)
            continue
        walk(k, out)


def narrate(path):
    t = Tree()
    t.feed(open(path, encoding="utf-8").read())
    root = t.root
    out = []
    head = next(root.find_all(lambda n: "masthead" in n.cls()), None)
    if head:
        eyebrow = next(head.find_all(lambda n: "eyebrow" in n.cls()), None)
        spans = [spoken(s.text()) for s in eyebrow.find_all(lambda n: n.tag == "span" and "sep" not in n.cls())] if eyebrow else []
        h1 = next(head.find_all(lambda n: n.tag == "h1"), None)
        title = spoken(h1.text()) if h1 else ""
        out.append(sentence(title))
        if spans:
            out.append(sentence(", ".join(spans)))
        sf = next(head.find_all(lambda n: "standfirst" in n.cls()), None)
        if sf:
            out.append(sentence(sf.text()))
    main = next(root.find_all(lambda n: n.tag == "main"), None) or next(root.find_all(lambda n: n.tag == "body"), None)
    if main:
        walk(main, out)
    out.append("")
    out.append("That's the end of the lesson. The quick reference sheet is linked at the bottom of the page. "
               "Bring any questions back to chat.")
    text = "\n".join(out)
    return re.sub(r"\n{3,}", "\n\n", text).strip() + "\n"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    txt = narrate(sys.argv[1])
    if len(sys.argv) > 2:
        open(sys.argv[2], "w", encoding="utf-8").write(txt)
    else:
        sys.stdout.write(txt)
