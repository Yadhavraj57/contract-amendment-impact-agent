import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  FileText,
  UploadCloud,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  GitCompare,
  Columns,
  Sparkles,
  Link2,
  Database,
  Search,
  ChevronRight,
  Loader2,
  Scale,
} from "lucide-react";
import "./App.css";

const API_BASE = "http://127.0.0.1:8001";

export default function App() {
  const [contracts, setContracts] = useState([]);
  const [docId, setDocId] = useState("");
  const [amendFile, setAmendFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [diffView, setDiffView] = useState("redline"); // "redline" | "split"
  const [reviewerEmail, setReviewerEmail] = useState("legal.counsel@enterprise.com");
  const [notes, setNotes] = useState("");
  const [decisionStatus, setDecisionStatus] = useState({});
  const [savingDecision, setSavingDecision] = useState(false);

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/contracts`)
      .then((res) => setContracts(res.data.contracts || []))
      .catch((err) => console.error("Failed to load baseline contracts:", err));
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!amendFile) return alert("Select a proposed amendment file first.");
    setLoading(true);
    setResult(null);
    setRiskFilter("ALL");
    setSearchQuery("");
    try {
      const form = new FormData();
      if (docId) form.append("doc_id", docId);
      form.append("amendment_file", amendFile);
      const res = await axios.post(`${API_BASE}/api/amendments/analyze`, form);
      setResult(res.data);
      if (res.data.doc_id) setDocId(res.data.doc_id);
      setSelectedIdx(0);
    } catch (err) {
      alert("Analysis failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (decision) => {
    if (!result || !activeChange) return;
    setSavingDecision(true);
    try {
      await axios.post(`${API_BASE}/api/amendments/decision`, {
        original_doc_id: result.doc_id,
        amendment_file_name: amendFile.name,
        section_number: activeChange.section_number,
        risk_level: activeChange.risk_level,
        decision,
        reviewer_email: reviewerEmail,
        reviewer_notes: notes,
      });
      setDecisionStatus((prev) => ({
        ...prev,
        [activeChange.section_number]: { decision, reviewer: reviewerEmail, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
      }));
      setNotes("");
    } catch (err) {
      alert("Failed to log decision: " + err.message);
    } finally {
      setSavingDecision(false);
    }
  };

  const riskCounts = useMemo(() => {
    const counts = { HIGH: 0, MEDIUM: 0, COSMETIC: 0 };
    (result?.changes || []).forEach((c) => {
      const key = (c.risk_level || "COSMETIC").toUpperCase();
      if (counts[key] !== undefined) counts[key] += 1;
      else counts.COSMETIC += 1;
    });
    return counts;
  }, [result]);

  const filteredChanges = useMemo(() => {
    if (!result?.changes) return [];
    return result.changes
      .map((item, originalIndex) => ({ ...item, originalIndex }))
      .filter((c) => {
        const matchesRisk = riskFilter === "ALL" || (c.risk_level || "").toUpperCase() === riskFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          c.section_number.toLowerCase().includes(q) ||
          (c.section_title || "").toLowerCase().includes(q) ||
          (c.what_changed || "").toLowerCase().includes(q);
        return matchesRisk && matchesSearch;
      });
  }, [result, riskFilter, searchQuery]);

  const activeChange = result?.changes?.[selectedIdx];
  const reviewedCount = Object.keys(decisionStatus).length;

  return (
    <div className="app-shell">
      {/* Top Navigation & Command Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Scale size={20} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1>Contract Amendment Impact Agent</h1>
              <span className="env-pill">AI Legal Triage</span>
            </div>
            <p className="subtitle">Supabase Baseline Vault • Deterministic Redline • ChromaDB Dependency Graph</p>
          </div>
        </div>

        <form className="command-bar" onSubmit={handleAnalyze}>
          <div className="control-group">
            <Database size={15} className="control-icon" />
            <select
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              className="baseline-select"
              title="Select baseline contract from Supabase"
            >
              <option value="">Auto-detect Baseline from Amendment</option>
              {contracts.map((c) => (
                <option key={c.doc_id} value={c.doc_id}>
                  {c.doc_id} — {c.title}
                </option>
              ))}
            </select>
          </div>

          <label className={`upload-pill ${amendFile ? "has-file" : ""}`}>
            <UploadCloud size={16} />
            <span className="upload-text">
              {amendFile ? amendFile.name : "Upload Amendment (.docx / .pdf)"}
            </span>
            <input
              type="file"
              accept=".docx,.pdf"
              onChange={(e) => setAmendFile(e.target.files[0])}
              hidden
            />
          </label>

          <button type="submit" className="run-btn" disabled={loading || !amendFile}>
            {loading ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Run Impact Analysis</span>
              </>
            )}
          </button>
        </form>
      </header>

      {/* Empty / Landing State */}
      {!result ? (
        <div className="landing-wrapper">
          <div className="landing-card">
            <div className="landing-badge">
              <Database size={14} />
              <span>{contracts.length} Baseline Contracts Indexed in Supabase</span>
            </div>
            <h2>Automated Redline & Downstream Clause Impact Review</h2>
            <p>
              Select an executed contract from your Supabase repository (or leave on auto-detect) and upload a counterparty amendment to generate word-level redlines, trace cross-clause dependencies, and record audit sign-offs.
            </p>

            <div className="feature-grid">
              <div className="feature-item">
                <GitCompare size={18} className="feat-icon blue" />
                <div>
                  <strong>Deterministic Redline</strong>
                  <span>Exact word-level additions and deletions with zero hallucinated edits.</span>
                </div>
              </div>
              <div className="feature-item">
                <Link2 size={18} className="feat-icon indigo" />
                <div>
                  <strong>ChromaDB Clause Tracing</strong>
                  <span>Surfaces downstream liabilities, SLAs, and survival clauses affected by edits.</span>
                </div>
              </div>
              <div className="feature-item">
                <ShieldAlert size={18} className="feat-icon amber" />
                <div>
                  <strong>Audit-Ready Sign-off</strong>
                  <span>Logs every Approve, Escalate, and Reject decision directly to Supabase Postgres.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : result.changes.length === 0 ? (
        <div className="landing-wrapper">
          <div className="landing-card">
            <CheckCircle2 size={36} className="feat-icon green" style={{ margin: "0 auto 12px" }} />
            <h2>No Substantive Differences Found</h2>
            <p>The uploaded amendment matches baseline contract <strong>{result.doc_id}</strong> across all parsed sections.</p>
          </div>
        </div>
      ) : (
        <>
          {/* Executive KPI & Filter Strip */}
          <div className="summary-strip">
            <div className="doc-meta">
              <span className="meta-label">ACTIVE BASELINE</span>
              <span className="meta-value">{result.doc_id}</span>
              <ChevronRight size={14} className="muted-icon" />
              <span className="meta-file">{amendFile?.name}</span>
            </div>

            <div className="kpi-pills">
              <button
                className={`kpi-pill ${riskFilter === "ALL" ? "active" : ""}`}
                onClick={() => setRiskFilter("ALL")}
              >
                <span>All Changes</span>
                <strong>{result.total_changes}</strong>
              </button>
              <button
                className={`kpi-pill high ${riskFilter === "HIGH" ? "active" : ""}`}
                onClick={() => setRiskFilter("HIGH")}
              >
                <ShieldAlert size={14} />
                <span>High Risk</span>
                <strong>{riskCounts.HIGH}</strong>
              </button>
              <button
                className={`kpi-pill medium ${riskFilter === "MEDIUM" ? "active" : ""}`}
                onClick={() => setRiskFilter("MEDIUM")}
              >
                <AlertTriangle size={14} />
                <span>Medium</span>
                <strong>{riskCounts.MEDIUM}</strong>
              </button>
              <button
                className={`kpi-pill cosmetic ${riskFilter === "COSMETIC" ? "active" : ""}`}
                onClick={() => setRiskFilter("COSMETIC")}
              >
                <span>Cosmetic</span>
                <strong>{riskCounts.COSMETIC}</strong>
              </button>
            </div>

            <div className="progress-indicator">
              <span>Reviewed</span>
              <strong>
                {reviewedCount} / {result.total_changes}
              </strong>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${(reviewedCount / result.total_changes) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Three-Pane Workspace */}
          <main className="three-pane">
            {/* Left Pane: Clause Navigator */}
            <aside className="pane left-pane">
              <div className="search-box">
                <Search size={14} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter sections or keywords..."
                />
              </div>

              <div className="clause-list">
                {filteredChanges.map((c) => {
                  const isSelected = c.originalIndex === selectedIdx;
                  const statusObj = decisionStatus[c.section_number];
                  return (
                    <div
                      key={c.section_number}
                      className={`clause-card ${isSelected ? "active" : ""}`}
                      onClick={() => setSelectedIdx(c.originalIndex)}
                    >
                      <div className="card-top">
                        <span className="sec-num">Section {c.section_number}</span>
                        <span className={`risk-badge ${(c.risk_level || "cosmetic").toLowerCase()}`}>
                          {c.risk_level}
                        </span>
                      </div>
                      <div className="card-title">{c.section_title}</div>
                      {statusObj && (
                        <div className={`logged-pill ${statusObj.decision.toLowerCase()}`}>
                          {statusObj.decision} • {statusObj.time}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Center Pane: Redline & Clause Comparison */}
            <section className="pane center-pane">
              <div className="center-header">
                <div>
                  <div className="eyebrow">CLAUSE DIFF INSPECTOR</div>
                  <h2>
                    Section {activeChange.section_number} — {activeChange.section_title}
                  </h2>
                </div>

                <div className="segmented-toggle">
                  <button
                    className={diffView === "redline" ? "active" : ""}
                    onClick={() => setDiffView("redline")}
                  >
                    <GitCompare size={14} />
                    <span>Unified Redline</span>
                  </button>
                  <button
                    className={diffView === "split" ? "active" : ""}
                    onClick={() => setDiffView("split")}
                  >
                    <Columns size={14} />
                    <span>Side-by-Side</span>
                  </button>
                </div>
              </div>

              {diffView === "redline" ? (
                <div className="redline-card">
                  <div className="redline-legend">
                    <span><i className="dot del" /> Removed from Baseline</span>
                    <span><i className="dot ins" /> Inserted by Amendment</span>
                  </div>
                  <div className="redline-content">
                    {activeChange.redline_tokens.map((tok, i) => {
                      if (tok.type === "delete") return <del key={i} className="del-tok">{tok.text} </del>;
                      if (tok.type === "insert") return <ins key={i} className="ins-tok">{tok.text} </ins>;
                      return <span key={i}>{tok.text} </span>;
                    })}
                  </div>
                </div>
              ) : (
                <div className="split-grid">
                  <div className="clause-doc-card baseline">
                    <div className="doc-card-header">
                      <FileText size={14} />
                      <span>Executed Baseline (Supabase)</span>
                    </div>
                    <p>{activeChange.original_text}</p>
                  </div>
                  <div className="clause-doc-card amended">
                    <div className="doc-card-header">
                      <FileText size={14} />
                      <span>Proposed Amendment</span>
                    </div>
                    <p>{activeChange.amended_text}</p>
                  </div>
                </div>
              )}

              {diffView === "redline" && (
                <div className="split-grid compact">
                  <div className="clause-doc-card baseline">
                    <div className="doc-card-header">
                      <span>Original Baseline Text</span>
                    </div>
                    <p>{activeChange.original_text}</p>
                  </div>
                  <div className="clause-doc-card amended">
                    <div className="doc-card-header">
                      <span>Proposed Amendment Text</span>
                    </div>
                    <p>{activeChange.amended_text}</p>
                  </div>
                </div>
              )}
            </section>

            {/* Right Pane: AI Triage, Downstream Dependencies & Audit Log */}
            <aside className="pane right-pane">
              <div className="panel-card">
                <div className="panel-title">
                  <Sparkles size={15} className="accent-indigo" />
                  <h3>AI Impact Assessment</h3>
                </div>

                <div className="triage-field">
                  <label>Summary of Change</label>
                  <p>{activeChange.what_changed}</p>
                </div>

                <div className="triage-field">
                  <label>Commercial & Legal Risk</label>
                  <p>{activeChange.why_it_matters}</p>
                </div>

                <div className="triage-field">
                  <label>Required Reviewers</label>
                  <div className="team-chips">
                    {activeChange.recommended_teams?.map((t) => (
                      <span key={t} className="team-chip">{t}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">
                  <Link2 size={15} className="accent-blue" />
                  <h3>Downstream Clause Dependencies</h3>
                </div>

                {activeChange.linked_clauses?.length === 0 ? (
                  <p className="empty-muted">No semantically linked downstream clauses detected.</p>
                ) : (
                  <div className="linked-list">
                    {activeChange.linked_clauses.map((lc) => (
                      <div key={lc.section_number} className="linked-card">
                        <div className="linked-top">
                          <strong>Section {lc.section_number}: {lc.section_title}</strong>
                          <ArrowUpRight size={13} />
                        </div>
                        <p>{lc.excerpt}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel-card audit-card">
                <div className="panel-title">
                  <ShieldAlert size={15} className="accent-emerald" />
                  <h3>Supabase Audit Sign-Off</h3>
                </div>

                <input
                  type="email"
                  className="audit-input"
                  value={reviewerEmail}
                  onChange={(e) => setReviewerEmail(e.target.value)}
                  placeholder="Reviewer email"
                />
                <textarea
                  rows="2"
                  className="audit-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add redline rationale or escalation notes..."
                />

                <div className="decision-grid">
                  <button
                    className="action-btn approve"
                    disabled={savingDecision}
                    onClick={() => handleDecision("Approved")}
                  >
                    <CheckCircle2 size={15} />
                    <span>Approve</span>
                  </button>
                  <button
                    className="action-btn escalate"
                    disabled={savingDecision}
                    onClick={() => handleDecision("Escalated")}
                  >
                    <AlertTriangle size={15} />
                    <span>Escalate</span>
                  </button>
                  <button
                    className="action-btn reject"
                    disabled={savingDecision}
                    onClick={() => handleDecision("Rejected")}
                  >
                    <XCircle size={15} />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </aside>
          </main>
        </>
      )}
    </div>
  );
}
