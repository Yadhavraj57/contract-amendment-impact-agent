import tempfile
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
 
from app.parser import extract_clauses
from app.diff_engine import compare_contracts
from app.clause_tracer import index_original_clauses, find_related_clauses
from app.impact_agent import analyze_clause_impact
from app.storage_audit import upload_to_bucket, save_audit_decision
 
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
 
@app.get("/health")
def health():
    return {"status": "ok", "service": "amendment-impact-agent"}
 
@app.post("/api/amendments/analyze")
async def analyze_amendment(
    doc_id: str = Form("MSA-2025-089"),
    original_file: UploadFile = File(...),
    amendment_file: UploadFile = File(...)
):
    orig_bytes = await original_file.read()
    amend_bytes = await amendment_file.read()
 
    # 1. Lock originals in Supabase Storage
    orig_path = upload_to_bucket("original-contracts", original_file.filename, orig_bytes)
    amend_path = upload_to_bucket("proposed-amendments", amendment_file.filename, amend_bytes)
 
    # 2. Extract clauses via Docling
    with tempfile.TemporaryDirectory() as tmp:
        p1 = Path(tmp) / original_file.filename
        p2 = Path(tmp) / amendment_file.filename
        p1.write_bytes(orig_bytes)
        p2.write_bytes(amend_bytes)
        orig_clauses = extract_clauses(str(p1))
        amend_clauses = extract_clauses(str(p2))
 
    # 3. Deterministic diff + ChromaDB indexing
    diffs = compare_contracts(orig_clauses, amend_clauses)
    index_original_clauses(doc_id, orig_clauses)
 
    # 4. Trace downstream clauses + AI impact analysis
    results = []
    for d in diffs:
        linked = find_related_clauses(doc_id, d["section_number"], f"{d['original_text']} {d['amended_text']}")
        impact = analyze_clause_impact(d, linked)
        results.append({**d, "linked_clauses": linked, **impact})
 
    return {
        "doc_id": doc_id,
        "storage_paths": {"original": orig_path, "amendment": amend_path},
        "total_changes": len(results),
        "changes": results
    }
 
@app.post("/api/amendments/decision")
def record_decision(req: DecisionRequest):
    saved = save_audit_decision(req.model_dump())
    return {"status": "saved", "record": saved}
