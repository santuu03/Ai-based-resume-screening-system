/**
 * pages/UploadPage.jsx
 *
 * Multi-resume upload page.
 * - Allows queuing multiple PDF/DOCX files at once
 * - Processes them one-by-one against a shared job description
 * - Shows per-file status (queued → uploading → analysing → done / error)
 * - After completion, shows a ranked results table
 */
import { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-hot-toast';
import {
  Upload, FileText, X, AlertCircle, CheckCircle2,
  Loader2, RefreshCw, Eye, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { uploadResume, analyzeResume } from '../services/api';
import ResultCard from '../components/ResultCard';
import JD_TEMPLATES from '../data/jdTemplates';

const MAX_SIZE = 16 * 1024 * 1024;
const ACCEPTED = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
};

// Status colours using CSS variables
function statusStyle(status) {
  if (status === 'done')      return { color: 'var(--success)', bg: 'var(--success-light)', border: 'var(--success-border)' };
  if (status === 'error')     return { color: 'var(--error)',   bg: 'var(--error-light)',   border: 'var(--error-border)' };
  if (status === 'uploading') return { color: 'var(--brand)',   bg: 'var(--brand-light)',   border: 'var(--brand-border)' };
  if (status === 'analysing') return { color: 'var(--warning)', bg: 'var(--warning-light)', border: 'var(--warning-border)' };
  // queued
  return { color: 'var(--text-tertiary)', bg: 'var(--bg-secondary)', border: 'var(--border-color)' };
}

function StatusPill({ status, message }) {
  const s = statusStyle(status);
  const labels = { queued: 'Queued', uploading: 'Uploading…', analysing: 'Analysing…', done: 'Complete', error: 'Error' };
  return (
    <span style={{ padding: '0.2rem 0.6rem', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, background: s.bg, color: s.color, border: `1px solid ${s.border}`, whiteSpace: 'nowrap' }}>
      {labels[status] || status}
    </span>
  );
}

export default function UploadPage() {
  const [files,       setFiles]       = useState([]);   // { id, file, status, result, error }
  const [jobTitle,    setJobTitle]    = useState('');
  const [jobDesc,     setJobDesc]     = useState('');
  const [running,     setRunning]     = useState(false);
  const [formError,   setFormError]   = useState('');
  const [expanded,    setExpanded]    = useState(null); // analysis_id of expanded card
  const runRef = useRef(false);

  /* ── File drop ──────────────────────────────────────────── */
  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length) {
      toast.error(`Rejected ${rejected.length} file(s) — check type and size.`);
    }
    const newEntries = accepted.map((f) => {
      // Basic smart prefill from filename
      let parsedName = f.name.replace(/\.(pdf|docx)$/i, '').replace(/[_-]/g, ' ');
      // remove multiple spaces
      parsedName = parsedName.replace(/\s+/g, ' ').trim();
      return {
        id:             Math.random().toString(36).slice(2),
        file:           f,
        candidateName:  parsedName,
        status:         'queued',
        result:         null,
        error:          '',
      };
    });
    setFiles((prev) => [...prev, ...newEntries]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept:   ACCEPTED,
    maxSize:  MAX_SIZE,
    multiple: true,   // ← allows multiple files
  });

  const removeFile = (id) => {
    if (running) return;
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const resetAll = () => {
    setFiles([]);
    setFormError('');
    setExpanded(null);
  };

  /* ── Update one file entry ──────────────────────────────── */
  const updateFile = (id, patch) =>
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  /* ── Process all queued files ──────────────────────────── */
  const handleAnalyse = async () => {
    setFormError('');

    const queued = files.filter((f) => f.status === 'queued' || f.status === 'error');
    if (queued.length === 0) { setFormError('Add at least one resume file.'); return; }
    if (queued.some(f => !f.candidateName.trim())) {
      setFormError('Every uploaded resume must have a candidate name.');
      return;
    }
    
    if (!jobDesc.trim())     { setFormError('Job description is required.'); return; }
    if (jobDesc.trim().length < 50) { setFormError('Job description must be at least 50 characters.'); return; }

    setRunning(true);
    runRef.current = true;

    for (const entry of queued) {
      if (!runRef.current) break;

      /* Step 1 — Upload */
      updateFile(entry.id, { status: 'uploading', error: '' });
      let resumeId;
      try {
        const up = await uploadResume(entry.file, entry.candidateName.trim());
        resumeId = up.data?.resume_id;
        if (!resumeId) throw new Error('No resume_id returned.');
      } catch (err) {
        updateFile(entry.id, { status: 'error', error: err.message });
        toast.error(`Upload failed: ${entry.file.name}`);
        continue;
      }

      /* Step 2 — Analyse */
      updateFile(entry.id, { status: 'analysing' });
      try {
        const an = await analyzeResume({
          resume_id:       resumeId,
          job_description: jobDesc.trim(),
          job_title:       jobTitle.trim() || 'Untitled Role',
        });
        updateFile(entry.id, { status: 'done', result: an.data });
        toast.success(`Done: ${entry.file.name}`);
      } catch (err) {
        updateFile(entry.id, { status: 'error', error: err.message });
        toast.error(`Analysis failed: ${entry.file.name}`);
      }
    }

    runRef.current = false;
    setRunning(false);
  };

  const stopProcessing = () => { runRef.current = false; };

  const doneFiles  = files.filter((f) => f.status === 'done');
  const hasResults = doneFiles.length > 0;

  /* ── Sort results by score desc for ranking ─────────────── */
  const ranked = [...doneFiles].sort(
    (a, b) => (b.result?.similarity?.score ?? 0) - (a.result?.similarity?.score ?? 0)
  );

  return (
    <div style={{ minHeight: '100vh', paddingTop: '5rem', paddingBottom: '4rem', paddingLeft: '1rem', paddingRight: '1rem', background: 'var(--bg-primary)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* ── Page Header ─────────────────────────────────── */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }} className="animate-fade-in">
          <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0', letterSpacing: '-0.02em' }}>
            Resume Screening System
          </h1>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 600, margin: '0 auto', fontSize: '1rem', lineHeight: 1.6 }}>
            Upload one or more resumes and enter the job description to generate ATS compatibility scores.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: hasResults ? 'minmax(340px, 420px) 1fr' : 'minmax(0, 660px)', justifyContent: 'center', alignItems: 'start' }}>

          {/* ═══ LEFT COLUMN — Form ════════════════════════════ */}
          <div>
            <div className="card animate-slide-up">
              {/* Card header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Analysis Setup</h2>
                {files.length > 0 && !running && (
                  <button onClick={resetAll} className="btn-secondary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}>
                    <RefreshCw style={{ width: 13, height: 13 }} /> Clear All
                  </button>
                )}
              </div>

              {/* Error banner */}
              {formError && (
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', padding: '0.875rem 1rem', borderRadius: 8, background: 'var(--error-light)', border: '1px solid var(--error-border)', marginBottom: '1.25rem' }} className="animate-fade-in">
                  <AlertCircle style={{ width: 17, height: 17, color: 'var(--error)', marginTop: 1, flexShrink: 0 }} />
                  <p style={{ color: 'var(--error)', fontSize: '0.85rem', margin: 0 }}>{formError}</p>
                </div>
              )}



              {/* Dropzone */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Resume Files <span style={{ color: 'var(--error)' }}>*</span>
                  <span style={{ fontWeight: 400, color: 'var(--text-tertiary)', marginLeft: '0.4rem' }}>(PDF or DOCX)</span>
                </label>
                <div
                  {...getRootProps()}
                  className={isDragActive ? 'dropzone-active' : ''}
                  style={{
                    border: `2px dashed ${isDragActive ? 'var(--brand)' : 'var(--card-border)'}`,
                    borderRadius: 10, padding: '1.5rem 1rem', textAlign: 'center',
                    cursor: running ? 'not-allowed' : 'pointer',
                    background: isDragActive ? 'var(--brand-light)' : 'var(--bg-secondary)',
                    transition: 'all 0.2s ease',
                    opacity: running ? 0.6 : 1,
                  }}
                >
                  <input {...getInputProps()} disabled={running} />
                  <Upload style={{ width: 26, height: 26, color: isDragActive ? 'var(--brand)' : 'var(--text-tertiary)', margin: '0 auto 0.6rem' }} />
                  <p style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.875rem', margin: '0 0 0.2rem 0' }}>
                    {isDragActive ? 'Drop files here' : 'Click to browse or drag & drop'}
                  </p>
                  <p style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', margin: 0 }}>Multiple files supported · Max 16 MB each</p>
                </div>
              </div>

              {/* File List */}
              {files.length > 0 && (
                <div style={{ marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {files.map((entry) => {
                    const s = statusStyle(entry.status);
                    const canEdit = !running && (entry.status === 'queued' || entry.status === 'error');
                    return (
                      <div key={entry.id}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.75rem', borderRadius: '8px', background: 'var(--card-bg)', border: `1px solid var(--border-color)` }}>
                          {/* File info row */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                            {entry.status === 'uploading' || entry.status === 'analysing'
                              ? <Loader2 style={{ width: 16, height: 16, color: s.color, flexShrink: 0, animation: 'spin 0.8s linear infinite' }} />
                              : entry.status === 'done'
                                ? <CheckCircle2 style={{ width: 16, height: 16, color: 'var(--success)', flexShrink: 0 }} />
                                : entry.status === 'error'
                                  ? <AlertCircle style={{ width: 16, height: 16, color: 'var(--error)', flexShrink: 0 }} />
                                  : <FileText style={{ width: 16, height: 16, color: 'var(--text-tertiary)', flexShrink: 0 }} />
                            }
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.file.name}</p>
                            </div>
                            <StatusPill status={entry.status} />
                            {!running && (
                              <button onClick={() => removeFile(entry.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem', color: 'var(--text-tertiary)', lineHeight: 1 }}>
                                <X style={{ width: 15, height: 15 }} />
                              </button>
                            )}
                          </div>
                          {/* Candidate Name Input */}
                          <div style={{ paddingLeft: '1.875rem' }}>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: '0.3rem' }}>Candidate Name</label>
                            <input
                              type="text"
                              value={entry.candidateName}
                              onChange={(e) => updateFile(entry.id, { candidateName: e.target.value })}
                              placeholder="Enter candidate name"
                              className="input-field"
                              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem', minHeight: '32px' }}
                              disabled={running}
                            />
                            {entry.candidateName.trim() === '' && (
                              <p style={{ color: 'var(--error)', fontSize: '0.7rem', margin: '0.2rem 0 0 0' }}>Candidate name is required</p>
                            )}
                          </div>
                          {/* Error/Result */}
                          {(entry.status === 'done' || entry.error) && (
                            <div style={{ paddingLeft: '1.875rem' }}>
                              {entry.status === 'done' && entry.result && (
                                <p style={{ fontSize: '0.75rem', color: 'var(--success)', margin: 0, fontWeight: 600 }}>
                                  Score: {entry.result.similarity?.score?.toFixed(1)}%
                                </p>
                              )}
                              {entry.error && (
                                <p style={{ fontSize: '0.75rem', color: 'var(--error)', margin: 0 }}>{entry.error}</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}



              {/* Target Role */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Target Role <span style={{ fontWeight: 400, color: 'var(--text-tertiary)' }}>(optional)</span>
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Backend Python Engineer"
                  className="input-field"
                  disabled={running}
                />
              </div>

              {/* ── Job Description ─────────────────────────── */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Job Description <span style={{ color: 'var(--error)' }}>*</span>
                  </label>
                  {/* Character counter */}
                  <span style={{ fontSize: '0.72rem', color: jobDesc.length > 0 && jobDesc.length < 50 ? 'var(--error)' : 'var(--text-tertiary)' }}>
                    {jobDesc.length < 50 && jobDesc.length > 0
                      ? `${50 - jobDesc.length} more chars needed`
                      : `${jobDesc.length} chars`}
                  </span>
                </div>

                {/* ── Template selector ─────────────────────── */}
                <div style={{ marginBottom: '0.625rem' }}>
                  <select
                    onChange={(e) => {
                      // Find the chosen template and fill the textarea.
                      // Value '' means manual entry — keep existing text.
                      const tpl = JD_TEMPLATES.find(t => t.id === e.target.value);
                      if (tpl) {
                        setJobDesc(tpl.text);
                        // Also pre-fill the role title if it's still empty
                        if (!jobTitle.trim()) setJobTitle(tpl.label);
                      }
                      // Reset selector back to placeholder so user can
                      // re-select the same template after editing
                      e.target.value = '';
                    }}
                    disabled={running}
                    defaultValue=""
                    className="input-field"
                    style={{ color: 'var(--input-text)', cursor: 'pointer' }}
                  >
                    <option value="" disabled>
                      Quick-fill from template…
                    </option>
                    {JD_TEMPLATES.map(tpl => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.label}
                      </option>
                    ))}
                  </select>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', margin: '0.3rem 0 0 0' }}>
                    Select a template to auto-fill, then edit as needed.
                  </p>
                </div>

                {/* ── Editable textarea ─────────────────────── */}
                <textarea
                  value={jobDesc}
                  onChange={(e) => setJobDesc(e.target.value)}
                  placeholder="Paste or type the full job requirements, responsibilities, and required skills…"
                  rows={8}
                  className="input-field"
                  style={{ resize: 'vertical', minHeight: 140 }}
                  disabled={running}
                />
              </div>

              {/* Submit / Stop */}
              {!running ? (
                <button onClick={handleAnalyse} className="btn-primary" style={{ width: '100%', padding: '0.875rem', fontSize: '0.95rem', justifyContent: 'center' }}>
                  <Upload style={{ width: 18, height: 18 }} />
                  {files.filter(f => f.status === 'queued' || f.status === 'error').length > 1
                    ? `Analyse ${files.filter(f => f.status === 'queued' || f.status === 'error').length} Resumes`
                    : 'Analyse Resume'
                  }
                </button>
              ) : (
                <button onClick={stopProcessing} style={{ width: '100%', padding: '0.875rem', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderRadius: 8, background: 'var(--error-light)', border: '1px solid var(--error-border)', color: 'var(--error)', fontWeight: 600, cursor: 'pointer' }}>
                  <X style={{ width: 18, height: 18 }} /> Stop Processing
                </button>
              )}
            </div>

            {/* View full rankings link */}
            {hasResults && (
              <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                <Link to="/results" className="btn-secondary" style={{ fontSize: '0.82rem', padding: '0.4rem 1rem' }}>
                  View All Rankings →
                </Link>
              </div>
            )}
          </div>

          {/* ═══ RIGHT COLUMN — Results ════════════════════════ */}
          {hasResults && (
            <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Results — {ranked.length} Resume{ranked.length !== 1 ? 's' : ''} Analysed
              </h2>

              {/* Summary table */}
              <div className="card-flat" style={{ padding: 0, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Rank', 'File', 'Score', 'Matched', 'Missing', 'Details'].map(h => (
                        <th key={h} style={{ padding: '0.6rem 0.875rem', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', background: 'var(--table-header-bg)', borderBottom: '1px solid var(--table-border)', textAlign: h === 'Rank' || h === 'Score' ? 'center' : 'left' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((entry, idx) => {
                      const r = entry.result;
                      const score = r?.similarity?.score ?? 0;
                      const scoreColor = score >= 70 ? 'var(--success)' : score >= 50 ? 'var(--warning)' : 'var(--error)';
                      const isExpanded = expanded === entry.id;
                      return (
                        <>
                          <tr key={entry.id} style={{ borderBottom: '1px solid var(--table-border)' }}>
                            <td style={{ textAlign: 'center', padding: '0.6rem 0.875rem', fontWeight: 700, color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>#{idx + 1}</td>
                            <td style={{ padding: '0.6rem 0.875rem' }}>
                              <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)', margin: 0, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {entry.candidateName || (entry.file.name ? entry.file.name.replace(/\.(pdf|docx)$/i, '') : 'Unknown Candidate')}
                              </p>
                            </td>
                            <td style={{ textAlign: 'center', padding: '0.6rem 0.875rem' }}>
                              <span style={{ fontWeight: 700, color: scoreColor, fontSize: '0.9rem' }}>{score.toFixed(1)}%</span>
                            </td>
                            <td style={{ padding: '0.6rem 0.875rem' }}>
                              <span style={{ fontWeight: 600, color: 'var(--success)', fontSize: '0.85rem' }}>{r?.matched_skills?.length ?? 0}</span>
                            </td>
                            <td style={{ padding: '0.6rem 0.875rem' }}>
                              <span style={{ fontWeight: 600, color: 'var(--error)', fontSize: '0.85rem' }}>{r?.missing_skills?.length ?? 0}</span>
                            </td>
                            <td style={{ padding: '0.6rem 0.875rem' }}>
                              <button
                                onClick={() => setExpanded(isExpanded ? null : entry.id)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3rem 0.6rem', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, color: 'var(--brand)', background: 'var(--brand-light)', border: '1px solid var(--brand-border)', cursor: 'pointer' }}
                              >
                                {isExpanded ? <ChevronUp style={{ width: 12, height: 12 }} /> : <ChevronDown style={{ width: 12, height: 12 }} />}
                                {isExpanded ? 'Hide' : 'Show'}
                              </button>
                            </td>
                          </tr>
                          {/* Expanded detail row */}
                          {isExpanded && (
                            <tr key={`${entry.id}-detail`}>
                              <td colSpan={6} style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                                <ResultCard result={entry.result} />
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
