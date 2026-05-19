/**
 * components/CandidateRanking.jsx (ATS v2 — Fixed Delete + Key Fix)
 *
 * Fix: deleteCandidate() now correctly uses the response from the
 *      interceptor-unwrapped API (returns { success, data } object,
 *      not a raw axios response). Confirmation uses an inline
 *      confirm row instead of window.confirm() which can be blocked.
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Info, Trash2, Eye, AlertTriangle, X, FileText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { deleteCandidate } from '../services/api';

// ── Inline confirmation row ───────────────────────────────────
// Replaces window.confirm() which some browsers block silently.
function ConfirmDeleteRow({ candidate, onConfirm, onCancel, isDeleting }) {
  let name = candidate.candidateName || candidate.candidate_name || candidate.file_name || 'Unknown Candidate';
  if (/^[0-9a-f]{32}(\.(pdf|docx))?$/i.test(name)) name = 'Unknown Candidate';
  else name = name.replace(/\.(pdf|docx)$/i, '');
  return (
    <tr>
      <td colSpan={8} style={{ padding: '0.75rem 1rem', background: 'var(--error-light)', borderBottom: '1px solid var(--error-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <AlertTriangle style={{ width: 16, height: 16, color: 'var(--error)', flexShrink: 0 }} />
          <span style={{ fontSize: '0.85rem', color: 'var(--error)', fontWeight: 500 }}>
            Permanently delete <strong>"{name}"</strong>? This cannot be undone.
          </span>
          <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
            <button
              onClick={onCancel}
              disabled={isDeleting}
              className="btn-secondary"
              style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }}
            >
              <X style={{ width: 13, height: 13 }} /> Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isDeleting}
              className="btn-danger"
              style={{ padding: '0.3rem 0.8rem', fontSize: '0.78rem' }}
            >
              {isDeleting
                ? 'Deleting…'
                : <><Trash2 style={{ width: 13, height: 13 }} /> Yes, Delete</>
              }
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
}

// ── Status badge ─────────────────────────────────────────────
function StatusBadge({ score, label }) {
  const style =
    score >= 85 ? { bg: 'var(--success-light)', color: 'var(--success)', border: 'var(--success-border)' } :
    score >= 70 ? { bg: 'var(--brand-light)',   color: 'var(--brand)',   border: 'var(--brand-border)' } :
    score >= 50 ? { bg: 'var(--warning-light)', color: 'var(--warning)', border: 'var(--warning-border)' } :
                  { bg: 'var(--error-light)',   color: 'var(--error)',   border: 'var(--error-border)' };
  return (
    <span style={{
      padding: '0.2rem 0.6rem', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600,
      background: style.bg, color: style.color, border: `1px solid ${style.border}`,
      whiteSpace: 'nowrap',
    }}>
      {label || '—'}
    </span>
  );
}

// ── Sort button ───────────────────────────────────────────────
function SortBtn({ field, currentField, dir, onSort, children }) {
  const active = field === currentField;
  return (
    <button
      onClick={() => onSort(field)}
      style={{
        display: 'flex', alignItems: 'center', gap: '0.25rem',
        background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        color: active ? 'var(--brand)' : 'inherit',
        fontWeight: active ? 700 : 'inherit',
        fontSize: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit',
      }}
    >
      {children}
      <ArrowUpDown style={{ width: 10, height: 10, opacity: active ? 1 : 0.5 }} />
    </button>
  );
}

// ── Main component ────────────────────────────────────────────
export default function CandidateRanking({ candidates = [], onDeleted }) {
  const [sortField,   setSortField]   = useState('score');
  const [sortDir,     setSortDir]     = useState('desc');
  // pendingDelete holds the analysis_id that is showing an inline confirm
  const [pendingDelete, setPendingDelete] = useState(null);
  // deletingId holds the analysis_id actively being deleted (spinner)
  const [deletingId,  setDeletingId]  = useState(null);

  // ── Sorting ─────────────────────────────────────────────
  const toggleSort = (field) => {
    if (sortField === field) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else { setSortField(field); setSortDir('desc'); }
  };

  const sorted = [...candidates].sort((a, b) => {
    let va, vb;
    if      (sortField === 'score')  { va = a.score       ?? 0; vb = b.score       ?? 0; }
    else if (sortField === 'skill')  { va = a.skill_score ?? 0; vb = b.skill_score ?? 0; }
    else { // name
      va = (a.candidateName || a.candidate_name || a.file_name || 'Unknown Candidate');
      if (/^[0-9a-f]{32}(\.(pdf|docx))?$/i.test(va)) va = 'Unknown Candidate'; else va = va.replace(/\.(pdf|docx)$/i, '');
      vb = (b.candidateName || b.candidate_name || b.file_name || 'Unknown Candidate');
      if (/^[0-9a-f]{32}(\.(pdf|docx))?$/i.test(vb)) vb = 'Unknown Candidate'; else vb = vb.replace(/\.(pdf|docx)$/i, '');
      va = va.toLowerCase();
      vb = vb.toLowerCase();
    }
    if (typeof va === 'number') return sortDir === 'desc' ? vb - va : va - vb;
    return sortDir === 'desc' ? vb.localeCompare(va) : va.localeCompare(vb);
  });

  // ── View Resume ──────────────────────────────────────────
  // Opens PDF inline in a new tab; DOCX triggers a download.
  // Uses: GET /api/resumes/<resume_id>/file
  //
  // SAFETY: Only called when has_file === true (set by the backend).
  // Legacy records (resume_id = "inline" or file_path = null) have
  // has_file = false, so this function is never called for them.
  const handleViewResume = (candidate) => {
    const { resume_id, file_format, file_name, has_file } = candidate;

    // Guard 1: backend said file is not available
    if (!has_file) {
      toast('Resume file not available for this record.\nIt was uploaded before file storage was enabled.', {
        icon: '⚠️', duration: 4000,
      });
      return;
    }

    // Guard 2: resume_id must be a valid UUID (36 chars with 4 dashes)
    if (!resume_id || resume_id.length !== 36 || resume_id.split('-').length !== 5) {
      toast.error('Invalid resume ID — cannot open file.');
      return;
    }

    // Build the URL using the Vite proxy path
    const url = `/api/resumes/${resume_id}/file`;

    if (!file_format || file_format.toLowerCase() === 'pdf') {
      // PDF: open inline in new tab
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      // DOCX: trigger browser download via temporary <a> element
      const a    = document.createElement('a');
      a.href     = url;
      a.download = file_name || 'resume.docx';
      a.target   = '_blank';
      a.rel      = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  // ── Delete flow ──────────────────────────────────────────
  const handleDeleteClick  = (id) => setPendingDelete(id);
  const handleDeleteCancel = ()   => setPendingDelete(null);

  const handleDeleteConfirm = async (candidate) => {
    const id = candidate.analysis_id;
    setDeletingId(id);
    try {
      // deleteCandidate returns the interceptor-unwrapped response:
      // { success: true, data: { analysis_id, message } }
      const res = await deleteCandidate(id);

      if (res && res.success) {
        toast.success('Candidate deleted successfully');
        setPendingDelete(null);
        // Tell the parent to remove this row from its state immediately —
        // no page reload needed.
        onDeleted?.(id);
      } else {
        throw new Error(res?.error || 'Delete returned unsuccessful');
      }
    } catch (err) {
      toast.error(`Delete failed: ${err.message}`);
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  // ── Empty state ──────────────────────────────────────────
  if (candidates.length === 0) {
    return (
      <div className="card-flat" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
        <div style={{ width: 56, height: 56, borderRadius: 12, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
          <Info style={{ width: 26, height: 26, color: 'var(--text-tertiary)' }} />
        </div>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
          No candidates yet
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: '0 0 1.5rem 0' }}>
          Upload and analyse resumes to build a candidate ranking list.
        </p>
        <Link to="/upload" className="btn-primary" style={{ fontSize: '0.875rem' }}>
          Upload Resume
        </Link>
      </div>
    );
  }

  // ── Table ─────────────────────────────────────────────────
  return (
    <div className="card-flat" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Header bar */}
      <div style={{
        padding: '1.1rem 1.5rem', borderBottom: '1px solid var(--border-color)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexWrap: 'wrap', gap: '0.75rem',
      }}>
        <div>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.2rem 0' }}>
            Candidate Rankings
          </h2>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.72rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Info style={{ width: 11, height: 11 }} />
            ATS Score = Skill Match (60%) + Text Similarity (40%)
          </p>
        </div>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 500 }}>
          {candidates.length} Candidate{candidates.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="ranking-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ width: 52, textAlign: 'center' }}>Rank</th>
              <th><SortBtn field="name" currentField={sortField} dir={sortDir} onSort={toggleSort}>Candidate</SortBtn></th>
              <th>Role</th>
              <th style={{ textAlign: 'center' }}>
                <SortBtn field="score" currentField={sortField} dir={sortDir} onSort={toggleSort}>ATS Score</SortBtn>
              </th>
              <th style={{ textAlign: 'center' }} title="Skill match — weighted 60%">
                <SortBtn field="skill" currentField={sortField} dir={sortDir} onSort={toggleSort}>Skill%</SortBtn>
              </th>
              <th style={{ textAlign: 'center' }} title="TF-IDF text similarity — weighted 40%">Text%</th>
              <th style={{ textAlign: 'center' }}>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c, idx) => {
              let name = c.candidateName || c.candidate_name || c.file_name || 'Unknown Candidate';
              if (/^[0-9a-f]{32}(\.(pdf|docx))?$/i.test(name)) name = 'Unknown Candidate';
              else name = name.replace(/\.(pdf|docx)$/i, '');
              const score  = c.score ?? 0;
              const isPending = pendingDelete === c.analysis_id;
              const isDeleting = deletingId  === c.analysis_id;

              return (
                <React.Fragment key={c.analysis_id}>
                  {/* ── Candidate row ───────────────────── */}
                  <tr
                    style={{ opacity: isDeleting ? 0.5 : 1, transition: 'opacity 0.2s ease' }}
                  >
                    <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </td>

                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{name}</div>
                    </td>

                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                      {c.job_title || '—'}
                    </td>

                    <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.925rem' }}>
                      {score.toFixed(1)}%
                    </td>

                    <td style={{ textAlign: 'center', fontWeight: 600, color: 'var(--success)', fontSize: '0.875rem' }}>
                      {c.skill_score != null ? `${c.skill_score.toFixed(0)}%` : '—'}
                    </td>

                    <td style={{ textAlign: 'center', fontWeight: 600, color: 'var(--brand)', fontSize: '0.875rem' }}>
                      {c.text_score != null ? `${c.text_score.toFixed(0)}%` : '—'}
                    </td>

                    <td style={{ textAlign: 'center' }}>
                      <StatusBadge score={score} label={c.score_label} />
                    </td>

                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                        {/* View report (detail analysis page) */}
                        <Link
                          to={`/results/${c.analysis_id}`}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                            padding: '0.3rem 0.6rem', borderRadius: 6,
                            fontSize: '0.72rem', fontWeight: 600,
                            color: 'var(--brand)', background: 'var(--brand-light)',
                            border: '1px solid var(--brand-border)', textDecoration: 'none',
                          }}
                        >
                          <Eye style={{ width: 12, height: 12 }} /> Report
                        </Link>

                        {/* View Resume — opens/downloads the actual uploaded file.
                            Disabled for legacy records that don't have a stored file. */}
                        <button
                          onClick={() => handleViewResume(c)}
                          disabled={!c.has_file}
                          title={
                            !c.has_file
                              ? 'Resume file not available (uploaded before file storage was enabled)'
                              : c.file_format === 'pdf'
                                ? 'Open PDF in new tab'
                                : 'Download DOCX'
                          }
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                            padding: '0.3rem 0.6rem', borderRadius: 6,
                            fontSize: '0.72rem', fontWeight: 600,
                            color:      c.has_file ? 'var(--success)'       : 'var(--text-tertiary)',
                            background: c.has_file ? 'var(--success-light)' : 'var(--bg-secondary)',
                            border:     `1px solid ${c.has_file ? 'var(--success-border)' : 'var(--border-color)'}`,
                            cursor:     c.has_file ? 'pointer' : 'not-allowed',
                            opacity:    c.has_file ? 1 : 0.55,
                          }}
                        >
                          <FileText style={{ width: 12, height: 12 }} /> Resume
                        </button>

                        {/* Delete — shows inline confirm row instead of window.confirm */}
                        <button
                          onClick={() => handleDeleteClick(c.analysis_id)}
                          disabled={isDeleting || !!pendingDelete}
                          className="btn-danger"
                          title="Delete candidate"
                          style={{ padding: '0.3rem 0.5rem' }}
                        >
                          <Trash2 style={{ width: 13, height: 13 }} />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* ── Inline confirm row (shown below the candidate row) ── */}
                  {isPending && (
                    <ConfirmDeleteRow
                      key={`confirm-${c.analysis_id}`}
                      candidate={c}
                      onConfirm={() => handleDeleteConfirm(c)}
                      onCancel={handleDeleteCancel}
                      isDeleting={isDeleting}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
