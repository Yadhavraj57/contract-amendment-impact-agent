import re
import difflib
 
def _map_amendment_section(amend_clause: dict, original_map: dict) -> str | None:
    sec_num = amend_clause["section_number"]
    if sec_num in original_map:
        return sec_num
    # Check if amendment heading explicitly mentions "SECTION X.Y"
    m = re.search(r"SECTION\s+(\d+(?:\.\d+)*)", amend_clause["text"], re.IGNORECASE)
    if m and m.group(1) in original_map:
        return m.group(1)
    return None
 
def compare_contracts(original_clauses: list[dict], amendment_clauses: list[dict]) -> list[dict]:
    orig_map = {c["section_number"]: c for c in original_clauses}
    diffs = []
 
    for amend in amendment_clauses:
        target_sec = _map_amendment_section(amend, orig_map)
        if not target_sec:
            continue
 
        orig = orig_map[target_sec]
        orig_words = orig["text"].split()
        amend_words = amend["text"].split()
 
        if orig_words == amend_words:
            continue
 
        matcher = difflib.SequenceMatcher(None, orig_words, amend_words)
        redline_tokens = []
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag == "equal":
                redline_tokens.append({"type": "equal", "text": " ".join(orig_words[i1:i2])})
            elif tag == "delete":
                redline_tokens.append({"type": "delete", "text": " ".join(orig_words[i1:i2])})
            elif tag == "insert":
                redline_tokens.append({"type": "insert", "text": " ".join(amend_words[j1:j2])})
            elif tag == "replace":
                redline_tokens.append({"type": "delete", "text": " ".join(orig_words[i1:i2])})
                redline_tokens.append({"type": "insert", "text": " ".join(amend_words[j1:j2])})
 
        diffs.append({
            "section_number": target_sec,
            "section_title": orig["section_title"],
            "original_text": orig["text"],
            "amended_text": amend["text"],
            "redline_tokens": redline_tokens
        })
    return diffs
