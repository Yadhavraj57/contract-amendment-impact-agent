import re
from pathlib import Path
 
def _extract_raw_text(file_path: str) -> str:
    p = Path(file_path)
    suffix = p.suffix.lower()
 
    if suffix == ".docx":
        from docx import Document
        doc = Document(str(p))
        lines = [para.text.strip() for para in doc.paragraphs if para.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    lines.append(row_text)
        return "\n".join(lines)
 
    if suffix == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(str(p))
        return "\n".join((page.extract_text() or "") for page in reader.pages)
 
    return p.read_text(encoding="utf-8", errors="ignore")
 
def extract_clauses(file_path: str) -> list[dict]:
    text = _extract_raw_text(file_path)
    pattern = re.compile(r"(?m)^(?:#+\s*)?(\d+(?:\.\d+)*)\s+(.+)$")
    matches = list(pattern.finditer(text))
 
    if not matches:
        return [{"section_number": "0", "section_title": "Full Document", "text": text.strip()}]
 
    clauses = []
    for idx, match in enumerate(matches):
        sec_num = match.group(1).strip()
        first_line = match.group(2).strip()
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        full_text = f"{first_line}\n{body}".strip() if body else first_line
        title = first_line[:60] if len(first_line) <= 60 else first_line[:57] + "..."
        clauses.append({
            "section_number": sec_num,
            "section_title": title,
            "text": full_text,
        })
    return clauses
