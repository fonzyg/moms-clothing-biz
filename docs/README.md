# Project documentation

- [Engineering case study](ENGINEERING-CASE-STUDY.md): the starting demo, requirements, diagrams, data and API design, security, delivery, production evidence, operations, tradeoffs, and a **proposed** Java/Spring Boot migration.
- [Printable PDF](../output/pdf/luna-rose-engineering-case-study.pdf): the same report, with vector diagrams and clickable evidence/reference links.
- [Conversational engineering walkthrough](../deploy/ENGINEERING-WALKTHROUGH.md): a simpler explanation of how the pieces fit together.
- [Production verification](../deploy/PRODUCTION-VERIFICATION.md): recorded live upload, edit, replacement, retirement, restoration, persistence, and access checks.
- [Final review](../deploy/FINAL-REVIEW.md): reliability corrections, fresh live/server checks, and remaining host maintenance.
- [Owner guide in Spanish](../deploy/CATALOG.md) and [production operations guide](../deploy/README.md).

The case study is a dated project record. Update the Markdown source when the architecture or verified behavior changes, then rebuild the PDF:

```bash
python3 -m venv .venv-docs
source .venv-docs/bin/activate
pip install -r docs/requirements.txt
python docs/build_report.py
```

The generator reads `docs/ENGINEERING-CASE-STUDY.md`. Mermaid diagrams appear in the Markdown source; matching vector drawings for the PDF are defined in `docs/build_report.py`. Keep both versions consistent when changing a diagram. Page-break comments organize the printable report. ReportLab bundles the body fonts used by the PDF, so no system font path is required.

After rebuilding, render and inspect every page before committing it. Poppler is a separate optional review tool:

```bash
mkdir -p tmp/pdfs
pdftoppm -r 110 -png output/pdf/luna-rose-engineering-case-study.pdf tmp/pdfs/report
```

Keep report-generation dependencies separate from the application dependencies. Add any course-specific cover information and required AI-assistance disclosure before academic submission. The proposed Java migration is documented for future work; the live API remains Python/FastAPI.
