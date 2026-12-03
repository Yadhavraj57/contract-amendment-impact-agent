import sys
from pathlib import Path
ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import re
import tempfile
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
 
from app.parser import extract_clauses
from app.diff_engine import compare_contracts
from agents.clause_tracer import index_original_clauses, find_related_clauses
from agents.impact_agent import analyze_clause_impact
from app.storage_audit import (
    upload_to_bucket,
    save_audit_decision,
    upsert_baseline_contract,
    list_baseline_contracts,
    get_baseline_contract,
)
 
app = FastAPI(title="Idea 3: Amendment & Change Impact Analysis API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
 
 
class DecisionRequest(BaseModel):
    original_doc_id: str
    amendment_file_name: str
    section_number: str
    risk_level: str
    decision: str
    reviewer_email: str
    reviewer_notes: str = ""
 
 
def detect_doc_id(filename: str, clauses: list[dict]) -> str | None:
    sample = filename + " " + " ".join(c.get("text", "") for c in clauses[:4])
    match = re.search(r"\b(?:MSA|NDA|SOW|UCA)-\d{4}-\d+\b", sample, re.IGNORECASE)
    return match.group(0).upper() if match else None
 
 
@app.get("/health")
def health():
    return {"status": "ok", "service": "amendment-impact-agent"}
 
 
@app.get("/api/contracts")
def get_contracts():
    return {"contracts": list_baseline_contracts()}
 
 
@app.post("/api/amendments/analyze")
async def analyze_amendment(
    doc_id: Optional[str] = Form(None),
    amendment_file: UploadFile = File(...),
    original_file: Optional[UploadFile] = File(None),
):
    amend_bytes = await amendment_file.read()
    amend_path = upload_to_bucket("proposed-amendments", amendment_file.filename, amend_bytes)
 
    with tempfile.TemporaryDirectory() as tmp:
        p2 = Path(tmp) / amendment_file.filename
        p2.write_bytes(amend_bytes)
        amend_clauses = extract_clauses(str(p2))
 
        resolved_doc_id = (doc_id or "").strip() or detect_doc_id(amendment_file.filename, amend_clauses)
 
        if original_file is not None:
            orig_bytes = await original_file.read()
            orig_path = upload_to_bucket("original-contracts", original_file.filename, orig_bytes)
            p1 = Path(tmp) / original_file.filename
            p1.write_bytes(orig_bytes)
            orig_clauses = extract_clauses(str(p1))
 
            if not resolved_doc_id:
                resolved_doc_id = detect_doc_id(original_file.filename, orig_clauses) or Path(original_file.filename).stem.upper()
 
            index_original_clauses(resolved_doc_id, orig_clauses)
            upsert_baseline_contract(
                doc_id=resolved_doc_id,
                title=Path(original_file.filename).stem,
                file_name=original_file.filename,
                storage_path=orig_path,
                parsed_clauses=orig_clauses,
            )
        else:
            if not resolved_doc_id:
                raise HTTPException(
                    status_code=400,
                    detail="Could not auto-detect Contract ID from amendment. Please select a baseline contract.",
                )
            stored = get_baseline_contract(resolved_doc_id)
            if not stored:
                raise HTTPException(
                    status_code=404,
                    detail=f"Baseline contract '{resolved_doc_id}' not found in Supabase.",
                )
            orig_clauses = stored["parsed_clauses"]
            orig_path = stored["storage_path"]
            index_original_clauses(resolved_doc_id, orig_clauses)
 
    diffs = compare_contracts(orig_clauses, amend_clauses)
 
    results = []
    for d in diffs:
        linked = find_related_clauses(resolved_doc_id, d["section_number"], f"{d['original_text']} {d['amended_text']}")
        impact = analyze_clause_impact(d, linked)
        results.append({**d, "linked_clauses": linked, **impact})
 
    return {
        "doc_id": resolved_doc_id,
        "storage_paths": {"original": orig_path, "amendment": amend_path},
        "total_changes": len(results),
        "changes": results,
    }
 
 
@app.post("/api/amendments/decision")
def record_decision(req: DecisionRequest):
    saved = save_audit_decision(req.model_dump())
    return {"status": "saved", "record": saved}


