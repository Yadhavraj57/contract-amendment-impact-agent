import re
from pathlib import Path
from docling.document_converter import DocumentConverter
 
converter = DocumentConverter()
 
def extract_clauses(file_path: str) -> list[dict]:
    result = converter.convert(str(Path(file_path)))
    md_text = result.document.export_to_markdown()
 
    # Match numbered clause headings or lines like "1.2 ..." or "3.1 ..."
    pattern = re.compile(r"(?m)^(?:#+\s*)?(\d+(?:\.\d+)*)\s+(.+)$")
    matches = list(pattern.finditer(md_text))
 
    clauses = []
    if not matches:
        return [{"section_number": "0", "section_title": "Full Document", "text": md_text.strip()}]
 
    for idx, match in enumerate(matches):
        sec_num = match.group(1).strip()
        first_line = match.group(2).strip()
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(md_text)
        body = md_text[start:end].strip()
 
        full_text = f"{first_line}\n{body}".strip() if body else first_line
        title = first_line[:60] if len(first_line) <= 60 else first_line[:57] + "..."
 
        clauses.append({
            "section_number": sec_num,
            "section_title": title,
            "text": full_text
        })
    return clauses
