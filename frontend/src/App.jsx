import { useState } from "react";
import axios from "axios";
import "./App.css";
 
const API_BASE = "http://127.0.0.1:8001";
 
export default function App() {
  const [docId, setDocId] = useState("MSA-2025-089");
  const [origFile, setOrigFile] = useState(null);
  const [amendFile, setAmendFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [reviewerEmail, setReviewerEmail] = useState("legal.counsel@enterprise.com");
  const [notes, setNotes] = useState("");
  const [decisionStatus, setDecisionStatus] = useState({});
 
  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!origFile || !amendFile) return alert("Select both original and amendment files.");
    setLoading(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append("doc_id", docId);
      form.append("original_file", origFile);
      form.append("amendment_file", amendFile);
      const res = await axios.post(`${API_BASE}/api/amendments/analyze`, form);
      setResult(res.data);
      setSelectedIdx(0);
    } catch (err) {
      alert("Analysis failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };
 
  const handleDecision = async (decision) => {
    if (!result || !result.changes[selectedIdx]) return;
    const item = result.changes[selectedIdx];
    try {
      await axios.post(`${API_BASE}/api/amendments/decision`, {
        original_doc_id: result.doc_id,
        amendment_file_name: amendFile.name,
        section_number: item.section_number,
        risk_level: item.risk_level,
        decision,
        reviewer_email: reviewerEmail,
        reviewer_notes: notes,
      });
      setDecisionStatus((prev) => ({ ...prev, [item.section_number]: decision }));
      setNotes("");
    } catch (err) {
      alert("Failed to log decision: " + err.message);
    }
  };
 
  const activeChange = result?.changes?.[selectedIdx];
 
  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Amendment & Change Impact Agent</h1>
          <span className="subtitle">Deterministic Redline + ChromaDB Clause Tracing + AI Risk Triage</span>
        </div>
        <form className="upload-bar" onSubmit={handleAnalyze}>
          <input
            type="text"
            value={docId}
            onChange={(e) => setDocId(e.target.value)}
            placeholder="Contract ID"
            className="doc-input"
          />
          <label className="file-btn">
            {origFile ? origFile.name : "1. Original Contract"}
            <input type="file" accept=".docx,.pdf" onChange={(e) => setOrigFile(e.target.files[0])} hidden />
          </label>
          <label className="file-btn">
            {amendFile ? amendFile.name : "2. Proposed Amendment"}
            <input type="file" accept=".docx,.pdf" onChange={(e) => setAmendFile(e.target.files[0])} hidden />
          </label>
          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? "Analyzing..." : "Run Impact Analysis"}
          </button>
        </form>
      </header>
 
      {!result ? (
        <div className="empty-state">
          Upload a signed baseline contract and a proposed amendment (.docx or .pdf) to begin review.
        </div>
      ) : result.changes.length === 0 ? (
        <div className="empty-state">No substantive clause differences detected between these documents.</div>
      ) : (
        <main className="three-pane">
          <aside className="pane left-pane">
            <h3>Modified Sections ({result.total_changes})</h3>
            {result.changes.map((c, idx) => (
              <div
                key={c.section_number}
                className={`clause-card ${idx === selectedIdx ? "active" : ""}`}
                onClick={() => setSelectedIdx(idx)}
              >
                <div className="card-top">
                  <strong>Section {c.section_number}</strong>
                  <span className={`badge ${c.risk_level.toLowerCase()}`}>{c.risk_level}</span>
                </div>
                <div className="card-title">{c.section_title}</div>
                {decisionStatus[c.section_number] && (
                  <div className="decision-tag">Logged: {decisionStatus[c.section_number]}</div>
                )}
              </div>
            ))}
          </aside>
 
          <section className="pane center-pane">
            <h3>Word-Level Redline — Section {activeChange.section_number}</h3>
            <div className="redline-box">
              {activeChange.redline_tokens.map((tok, i) => {
                if (tok.type === "delete") return <del key={i} className="del-tok">{tok.text} </del>;
                if (tok.type === "insert") return <ins key={i} className="ins-tok">{tok.text} </ins>;
                return <span key={i}>{tok.text} </span>;
              })}
            </div>
 
            <div className="raw-compare">
              <div>
                <h4>Original Clause</h4>
                <p>{activeChange.original_text}</p>
              </div>
              <div>
                <h4>Proposed Amendment</h4>
                <p>{activeChange.amended_text}</p>
              </div>
            </div>
          </section>
 
          <aside className="pane right-pane">
            <h3>Impact & Downstream Dependencies</h3>
            <div className="impact-block">
              <label>What Changed</label>
              <p>{activeChange.what_changed}</p>
              <label>Why It Matters</label>
              <p>{activeChange.why_it_matters}</p>
              <label>Recommended Review Teams</label>
              <div className="chips">
                {activeChange.recommended_teams?.map((t) => (
                  <span key={t} className="chip">{t}</span>
                ))}
              </div>
            </div>
 
            <div className="linked-block">
              <h4>Linked Downstream Clauses (ChromaDB)</h4>
              {activeChange.linked_clauses?.length === 0 ? (
                <p className="muted">No downstream dependencies detected.</p>
              ) : (
                activeChange.linked_clauses.map((lc) => (
                  <div key={lc.section_number} className="linked-item">
                    <strong>Section {lc.section_number}: {lc.section_title}</strong>
                    <p>{lc.excerpt}</p>
                  </div>
                ))
              )}
            </div>
 
            <div className="decision-block">
              <h4>Record Audit Decision</h4>
              <input
                type="email"
                value={reviewerEmail}
                onChange={(e) => setReviewerEmail(e.target.value)}
                placeholder="Reviewer email"
              />
              <textarea
                rows="2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional audit notes..."
              />
              <div className="btn-row">
                <button className="btn-approve" onClick={() => handleDecision("Approved")}>Approve</button>
                <button className="btn-escalate" onClick={() => handleDecision("Escalated")}>Escalate</button>
                <button className="btn-reject" onClick={() => handleDecision("Rejected")}>Reject</button>
              </div>
            </div>
          </aside>
        </main>
      )}
    </div>
  );
}
