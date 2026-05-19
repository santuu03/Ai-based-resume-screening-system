/**
 * pages/ResultsPage.jsx (ATS v2)
 *
 * /results      → ranked candidate table with delete
 * /results/:id  → full single-analysis detail view
 *
 * Full dark/light mode via CSS variables.
 */
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, AlertCircle } from 'lucide-react';
import CandidateRanking from '../components/CandidateRanking';
import ResultCard        from '../components/ResultCard';
import { getResults, getResultById } from '../services/api';

export default function ResultsPage() {
  const { id } = useParams();

  const [candidates,   setCandidates]   = useState([]);
  const [singleResult, setSingleResult] = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');

  useEffect(() => { id ? loadSingle(id) : loadAll(); }, [id]);

  /* ── Load all candidates ──────────────────────────────────── */
  const loadAll = async () => {
    setLoading(true); setError('');
    try {
      const res = await getResults();
      setCandidates(res.data?.candidates || []);
    } catch (err) {
      setError(err.message || 'Failed to load results.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Load single analysis ─────────────────────────────────── */
  const loadSingle = async (analysisId) => {
    setLoading(true); setError('');
    try {
      const res = await getResultById(analysisId);
      const raw = res.data || {};
      setSingleResult({
        analysis_id:         raw.id,
        candidate_name:      raw.candidate_name,
        file_name:           raw.file_name,
        job_title:           raw.job_title,
        similarity: {
          score:       raw.similarity_score ?? 0,
          label:       raw.score_label      ?? '',
          icon:        raw.score_icon       ?? '',
          explanation: raw.explanation      ?? '',
        },
        ats_score_breakdown: raw.score_breakdown ?? {
          skill_score:  raw.skill_score  ?? 0,
          text_score:   raw.text_score   ?? 0,
          skill_weight: 60,
          text_weight:  40,
        },
        full_explanation: raw.full_explanation ?? raw.explanation ?? '',
        extraction_note:  raw.extraction_note  ?? '',
        sections_found:   raw.sections_found   ?? [],
        matched_skills:   raw.matched_skills   ?? [],
        missing_skills:   raw.missing_skills   ?? [],
        extra_skills:     raw.extra_skills     ?? [],
        skill_coverage:   raw.coverage_pct     ?? 0,
        recommendation:   raw.recommendation   ?? '',
      });
    } catch (err) {
      setError(err.message || 'Failed to load this result.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Delete callback — remove from list without full reload ─ */
  const handleDeleted = (analysisId) => {
    setCandidates((prev) => prev.filter((c) => c.analysis_id !== analysisId));
  };

  /* ── Shared: Loading & Error states ──────────────────────── */
  const LoadingState = () => (
    <div className="card-flat" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
      <div className="spinner" style={{ width: 32, height: 32, margin: '0 auto 1rem' }} />
      <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Loading…</p>
    </div>
  );

  const ErrorState = ({ retry }) => (
    <div style={{ padding: '2rem', background: 'var(--error-light)', border: '1px solid var(--error-border)', borderRadius: 10, textAlign: 'center' }}>
      <AlertCircle style={{ width: 28, height: 28, color: 'var(--error)', margin: '0 auto 0.75rem' }} />
      <p style={{ color: 'var(--error)', margin: '0 0 1rem 0', fontSize: '0.9rem' }}>{error}</p>
      <button onClick={retry} className="btn-secondary" style={{ fontSize: '0.85rem' }}>
        <RefreshCw style={{ width: 14, height: 14 }} /> Retry
      </button>
    </div>
  );

  /* ══════════════════════════════════════════════════════════
     Single detail view  /results/:id
     ══════════════════════════════════════════════════════════ */
  if (id) {
    return (
      <div style={{ minHeight: '100vh', paddingTop: '5rem', paddingBottom: '4rem', paddingLeft: '1rem', paddingRight: '1rem', background: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
            <Link to="/results" className="btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}>
              <ArrowLeft style={{ width: 14, height: 14 }} /> Back to Rankings
            </Link>
            <div>
              <h1 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Candidate Analysis Report
              </h1>
              <p style={{ color: 'var(--text-tertiary)', fontSize: '0.72rem', margin: '0.15rem 0 0 0', fontFamily: 'monospace' }}>
                {id}
              </p>
            </div>
          </div>

          {loading && <LoadingState />}
          {error   && <ErrorState retry={() => loadSingle(id)} />}
          {!loading && !error && singleResult && <ResultCard result={singleResult} />}
        </div>
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════
     All candidates view  /results
     ══════════════════════════════════════════════════════════ */
  return (
    <div style={{ minHeight: '100vh', paddingTop: '5rem', paddingBottom: '4rem', paddingLeft: '1rem', paddingRight: '1rem', background: 'var(--bg-primary)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }} className="animate-fade-in">
          <div>
            <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.3rem 0', letterSpacing: '-0.02em' }}>
              Applicant Database
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
              Compare candidates using objective ATS criteria. Click a row to view the full report.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button onClick={loadAll} disabled={loading} className="btn-secondary" style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem' }}>
              <RefreshCw style={{ width: 15, height: 15 }} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <Link to="/upload" className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
              + New Candidate
            </Link>
          </div>
        </div>

        {/* Content */}
        {loading && <LoadingState />}
        {error && !loading && <ErrorState retry={loadAll} />}
        {!loading && !error && (
          <div className="animate-slide-up">
            <CandidateRanking
              candidates={candidates}
              onDeleted={handleDeleted}
            />
          </div>
        )}

      </div>
    </div>
  );
}
