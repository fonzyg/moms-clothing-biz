#!/usr/bin/env python3
"""Build the school/portfolio PDF from ENGINEERING-CASE-STUDY.md.

Install docs/requirements.txt, then run this file from any directory.
The deliberately small Markdown reader supports this report's paragraphs,
headings, lists, tables, code blocks, page breaks, and named vector figures.
"""

from __future__ import annotations

import html
import re
from pathlib import Path

import reportlab
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/ENGINEERING-CASE-STUDY.md"
OUTPUT = ROOT / "output/pdf/luna-rose-engineering-case-study.pdf"
WIDTH = letter[0] - 96
INK = colors.HexColor("#243B3C")
ACCENT = colors.HexColor("#8A3F54")
MUTED = colors.HexColor("#5F6B73")
PALE = colors.HexColor("#F1F5F4")
RULE = colors.HexColor("#CFDBD8")


def register_fonts() -> None:
    font_dir = Path(reportlab.__file__).parent / "fonts"
    for name, filename in (
        ("ReportSans", "Vera.ttf"),
        ("ReportSans-Bold", "VeraBd.ttf"),
        ("ReportSans-Italic", "VeraIt.ttf"),
        ("ReportSans-BoldItalic", "VeraBI.ttf"),
    ):
        pdfmetrics.registerFont(TTFont(name, str(font_dir / filename)))
    pdfmetrics.registerFontFamily(
        "ReportSans", normal="ReportSans", bold="ReportSans-Bold",
        italic="ReportSans-Italic", boldItalic="ReportSans-BoldItalic",
    )


def inline(text: str) -> str:
    text = html.escape(text)
    text = re.sub(
        r"\[([^]]+)\]\((https://[^)]+)\)",
        r'<link href="\2" color="#8A3F54"><u>\1</u></link>', text,
    )
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    # A proportional font prevents long file names from forcing table overflow.
    return re.sub(r"`([^`]+)`", r'<font color="#45605D">\1</font>', text)


def make_styles():
    styles = getSampleStyleSheet()
    common = dict(fontName="ReportSans", textColor=INK, alignment=TA_LEFT)
    styles.add(ParagraphStyle(
        "ReportBody", fontSize=9.4, leading=13.3, spaceAfter=8,
        splitLongWords=True, **common,
    ))
    styles.add(ParagraphStyle(
        "ReportTitle", fontName="ReportSans-Bold", fontSize=31,
        leading=36, textColor=INK, spaceBefore=27, spaceAfter=17,
    ))
    styles.add(ParagraphStyle(
        "ReportSection", fontName="ReportSans-Bold", fontSize=19,
        leading=24, textColor=ACCENT, spaceAfter=14, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        "ReportSub", fontName="ReportSans-Bold", fontSize=11,
        leading=14.5, textColor=INK, spaceBefore=8, spaceAfter=6,
        keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        "ReportBullet", fontSize=9.2, leading=13.1, spaceAfter=6,
        leftIndent=13, firstLineIndent=-13, **common,
    ))
    styles.add(ParagraphStyle(
        "ReportCell", fontSize=8.6, leading=11.7, **common,
    ))
    styles.add(ParagraphStyle(
        "ReportCellHead", fontName="ReportSans-Bold", fontSize=8.7,
        leading=11.8, textColor=colors.white,
    ))
    styles.add(ParagraphStyle(
        "ReportCode", fontName="Courier", fontSize=8.6, leading=12,
        textColor=INK, backColor=PALE, borderPadding=10,
        spaceBefore=3, spaceAfter=12,
    ))
    return styles


def label(d: Drawing, x: float, y: float, text: str, size=8, bold=False,
          color=INK, anchor="middle") -> None:
    d.add(String(x, y, text, fontName="ReportSans-Bold" if bold else "ReportSans",
                 fontSize=size, fillColor=color, textAnchor=anchor))


def box(d: Drawing, x: float, y: float, w: float, h: float,
        lines: list[str], fill=PALE, title=True) -> None:
    d.add(Rect(x, y, w, h, rx=5, ry=5, fillColor=fill,
               strokeColor=RULE, strokeWidth=0.8))
    first_y = y + h / 2 + (len(lines) - 1) * 6 - 3
    for i, text in enumerate(lines):
        label(d, x + w / 2, first_y - i * 12, text, 8.1, title and i == 0)


def arrow(d: Drawing, points: list[tuple[float, float]], color=ACCENT) -> None:
    for (x1, y1), (x2, y2) in zip(points, points[1:]):
        d.add(Line(x1, y1, x2, y2, strokeColor=color, strokeWidth=1.2))
    (x1, y1), (x2, y2) = points[-2:]
    dx, dy = x2 - x1, y2 - y1
    length = (dx * dx + dy * dy) ** 0.5
    ux, uy = dx / length, dy / length
    d.add(Polygon([
        x2, y2, x2 - 5 * ux - 2.5 * uy, y2 - 5 * uy + 2.5 * ux,
        x2 - 5 * ux + 2.5 * uy, y2 - 5 * uy - 2.5 * ux,
    ], fillColor=color, strokeColor=color))


def figure(name: str) -> Drawing:
    if name == "architecture":
        d = Drawing(WIDTH, 255)
        box(d, 10, 206, 175, 40, ["Browser", "Customer or owner"])
        box(d, 335, 206, 171, 40, ["Cloudflare DNS", "Returns server address"])
        arrow(d, [(185, 233), (335, 233)])
        arrow(d, [(335, 217), (185, 217)])
        label(d, 260, 242, "1. DNS lookup", 7.7)
        label(d, 260, 204, "Address reply", 7.7)
        d.add(Rect(0, 5, WIDTH, 167, rx=7, ry=7, fillColor=None,
                   strokeColor=RULE, strokeWidth=1))
        label(d, 15, 155, "DIGITALOCEAN / UBUNTU LINUX", 8, True, anchor="start")
        box(d, 20, 100, 145, 41, ["Caddy", "HTTPS + owner login"])
        box(d, 207, 100, 287, 41, ["Web container / Nginx", "Serves React files to the browser"])
        box(d, 207, 40, 155, 41, ["API container", "Python + FastAPI"])
        box(d, 388, 25, 106, 56, ["store-data", "SQLite + uploads", "Persistent disk"])
        arrow(d, [(97, 206), (97, 141)])
        label(d, 109, 183, "2. Direct HTTPS", 7.7, anchor="start")
        arrow(d, [(165, 121), (207, 121)])
        arrow(d, [(165, 111), (184, 111), (184, 61), (207, 61)])
        label(d, 82, 60, "/api + /uploads", 8)
        arrow(d, [(362, 61), (388, 61)])
        label(d, 15, 17, "Three containers share the host's CPU, memory, and Linux kernel.",
              7.6, anchor="start")
        return d
    if name == "data":
        d = Drawing(WIDTH, 128)
        d.add(Rect(0, 5, WIDTH, 117, rx=7, ry=7, fillColor=None, strokeColor=RULE))
        label(d, 14, 105, "ONE PERSISTENT VOLUME: /app/data", 8, True, anchor="start")
        box(d, 12, 28, 228, 61, ["store.db / products row", "name, category, description, is_archived", "image_url = /uploads/example.png"])
        box(d, 301, 28, 203, 61, ["uploads/example.png", "Actual image file bytes", "Requested separately by the browser"])
        arrow(d, [(240, 58), (301, 58)])
        label(d, 270, 69, "reference", 7)
        return d
    if name == "delivery":
        d = Drawing(WIDTH, 95)
        steps = [
            ["Push main", "GitHub commit"], ["Verify", "Tests + build"],
            ["Restricted SSH", "Exact commit"], ["Server deploy", "Backup + build"],
            ["Wait + record", "Deployed commit"],
        ]
        w = 91
        gap = (WIDTH - 5 * w) / 4
        for i, lines in enumerate(steps):
            x = i * (w + gap)
            box(d, x, 31, w, 49, lines)
            if i < 4:
                arrow(d, [(x + w, 55), (x + w + gap, 55)])
        label(d, WIDTH / 2, 10, "GitHub runs the job; the Droplet runs the site.", 8)
        return d
    if name == "migration":
        d = Drawing(WIDTH, 117)
        box(d, 0, 32, 208, 61, ["Keep the existing boundary", "React + Caddy + API contract", "Keep database and photo references"])
        box(d, 287, 69, 229, 43, ["Current: Python / FastAPI", "Implemented and live"])
        box(d, 287, 10, 229, 43, ["Proposed: Java / Spring Boot", "Future replacement of API container"])
        arrow(d, [(208, 71), (247, 71), (247, 90), (287, 90)])
        arrow(d, [(208, 51), (247, 51), (247, 31), (287, 31)])
        label(d, 247, 8, "Choose one live API", 7.3)
        return d
    raise ValueError(f"Unknown figure: {name}")


class ReportDoc(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name == "ReportSection":
            key = f"section-{self.page}-{flowable.getPlainText().split('/')[0].strip()}"
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(flowable.getPlainText(), key, level=0)


def page_decoration(canvas, doc) -> None:
    canvas.saveState()
    canvas.setFillColor(ACCENT)
    canvas.rect(0, letter[1] - 7, letter[0], 7, stroke=0, fill=1)
    canvas.setFont("ReportSans-Bold", 7.4)
    canvas.setFillColor(MUTED)
    canvas.drawString(48, 759, "LUNA & ROSE BOUTIQUE")
    canvas.setFont("ReportSans", 7.1)
    canvas.drawRightString(letter[0] - 48, 759, "ENGINEERING CASE STUDY / DEC 2026")
    canvas.setStrokeColor(RULE)
    canvas.line(48, 43, letter[0] - 48, 43)
    canvas.setFont("ReportSans", 7.2)
    canvas.drawString(48, 28, "Implemented system + proposed Java extension")
    canvas.drawRightString(letter[0] - 48, 28, f"Page {doc.page}")
    canvas.restoreState()


def build_table(rows: list[str], styles) -> Table:
    cells = [[cell.strip() for cell in row.strip().strip("|").split("|")] for row in rows]
    cells.pop(1)  # Markdown separator row.
    count = len(cells[0])
    ratios = [0.32, 0.68] if count == 2 else [0.25, 0.38, 0.37]
    if cells[0][0].startswith("Method") or cells[0][0].startswith("File"):
        ratios = [0.43, 0.57]
    widths = [WIDTH * ratio for ratio in ratios]
    data = [
        [Paragraph(inline(cell), styles["ReportCellHead" if i == 0 else "ReportCell"])
         for cell in row]
        for i, row in enumerate(cells)
    ]
    table = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [PALE, colors.white]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, RULE),
    ]))
    table.spaceAfter = 10
    return table


def parse_source(source: str, styles) -> list:
    lines = source.splitlines()
    story = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue
        if line == "<!-- pagebreak -->":
            story.append(PageBreak())
        elif line.startswith("<!-- figure:"):
            story.extend([figure(line.split(":", 1)[1].split()[0]), Spacer(1, 9)])
        elif line.startswith("```"):
            language = line[3:]
            block = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                block.append(lines[i])
                i += 1
            # Named vector figures above replace the matching Mermaid block.
            if language != "mermaid":
                story.append(Preformatted("\n".join(block), styles["ReportCode"]))
        elif line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(lines[i])
                i += 1
            story.append(build_table(rows, styles))
            continue
        elif line.startswith("# "):
            story.append(Paragraph(inline(line[2:]), styles["ReportTitle"]))
            story.append(HRFlowable(width=58, thickness=3, color=ACCENT, hAlign="LEFT", spaceAfter=18))
        elif line.startswith("## "):
            story.append(Paragraph(inline(line[3:]), styles["ReportSection"]))
        elif line.startswith("### "):
            story.append(Paragraph(inline(line[4:]), styles["ReportSub"]))
        elif re.match(r"^(\d+\.|-) ", line):
            if line.startswith("- "):
                line = "-  " + line[2:]
            story.append(Paragraph(inline(line), styles["ReportBullet"]))
        else:
            block = [line]
            while i + 1 < len(lines) and lines[i + 1].strip():
                if re.match(r"^(#|\||```|<!--|\d+\. |- )", lines[i + 1].strip()):
                    break
                i += 1
                block.append(lines[i].strip())
            story.append(Paragraph(inline(" ".join(block)), styles["ReportBody"]))
        i += 1
    return story


def main() -> None:
    register_fonts()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = ReportDoc(
        str(OUTPUT), pagesize=letter, rightMargin=48, leftMargin=48,
        topMargin=53, bottomMargin=54, title="Luna & Rose Boutique - Engineering Case Study",
        author="Luna & Rose Boutique project", subject="Architecture, delivery, verification, and proposed Java migration",
        pageCompression=1,
    )
    doc.build(parse_source(SOURCE.read_text(encoding="utf-8"), make_styles()),
              onFirstPage=page_decoration, onLaterPages=page_decoration)
    print(OUTPUT)


if __name__ == "__main__":
    main()
