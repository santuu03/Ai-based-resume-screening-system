/**
 * components/ResultCard.jsx (ATS v2)
 *
 * Full dark/light mode support via CSS variables.
 * Shows score gauge, ATS breakdown bars, matched/missing skills,
 * and the AI recommendation.
 */
import { useState } from 'react';
import ScoreGauge from './ScoreGauge';
import SkillBadge from './SkillBadge';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';

// ── Collapsible section ───────────────────────────────────────
function Section({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden', background: 'var(--card-bg)' }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.75rem 1.1rem', background: 'var(--bg-secondary)',
          border: 'none', borderBottom: open ? '1px solid var(--border-color)' : 'none',
          cursor: 'pointer', textAlign: 'left', transition: 'background 0.15s ease',
        }}
      >
        <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{title}</span>
        {open
          ? <ChevronUp  style={{ width: 15, height: 15, color: 'var(--text-tertiary)' }} />
          : <ChevronDown style={{ width: 15, height: 15, color: 'var(--text-tertiary)' }} />
        }
      </button>
      {open && <div style={{ padding: '1.1rem' }}>{children}</div>}
    </div>
  );
}

// ── Score bar used in the breakdown section ───────────────────
function ScoreBar({ label, value, weight, barColor, note }) {
  return (
    <div style={{ marginBottom: '1.1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
        <span style={{ fontWeight: 500, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>weight {weight}%</span>
          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: barColor }}>{value.toFixed(1)}%</span>
        </div>
      </div>
      <div className="score-bar-track">
        <div className="score-bar-fill" style={{ width: `${Math.min(value, 100)}%`, background: barColor }} />
      </div>
      {note && (
        <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '0.4rem 0 0 0', lineHeight: 1.5 }}>{note}</p>
      )}
    </div>
  );
}

// ── Main card ─────────────────────────────────────────────────
export default function ResultCard({ result }) {
  if (!result) return null;

  const {
    similarity,
    ats_score_breakdown,
    full_explanation,
    extraction_note,
    sections_found  = [],
    matched_skills  = [],
    missing_skills  = [],
    extra_skills    = [],
    job_title,
    candidate_name,
    file_name,
    skill_coverage,
    recommendation,
  } = result;

  const score       = similarity?.score ?? 0;
  const breakdown   = ats_score_breakdown ?? {};
  const skillScore  = breakdown.skill_score  ?? 0;
  const textScore   = breakdown.text_score   ?? 0;
  const skillWeight = breakdown.skill_weight ?? 60;
  const textWeight  = breakdown.text_weight  ?? 40;

  let candidateNameDisplay = result.candidateName || candidate_name || file_name || 'Unknown Candidate';
  if (/^[0-9a-f]{32}(\.(pdf|docx))?$/i.test(candidateNameDisplay)) {
    candidateNameDisplay = 'Unknown Candidate';
  } else {
    candidateNameDisplay = candidateNameDisplay.replace(/\.(pdf|docx)$/i, '');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

      {/* ── Score header ─────────────────────────────────── */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1.5rem' }}>
        <ScoreGauge
          score={score}
          label={similarity?.label}
          icon={similarity?.icon}
          size={150}
        />
        <div style={{ flex: '1 1 260px' }}>
          <p style={{ fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-tertiary)', margin: '0 0 0.25rem 0' }}>Candidate</p>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.2rem 0', lineHeight: 1.2 }}>
            {candidateNameDisplay}
          </h2>
          <p style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)', margin: '0 0 0.6rem 0' }}>
            Role: {job_title || 'Position'}
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: 1.6, margin: '0 0 1rem 0' }}>
            {similarity?.explanation}
          </p>

          {/* Quick stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem' }}>
            {[
              { label: 'Matched', value: matched_skills.length, color: 'var(--success)', bg: 'var(--success-light)', border: 'var(--success-border)' },
              { label: 'Missing', value: missing_skills.length, color: 'var(--error)',   bg: 'var(--error-light)',   border: 'var(--error-border)' },
              { label: 'Coverage',value: `${skill_coverage ?? 0}%`, color: 'var(--brand)', bg: 'var(--brand-light)', border: 'var(--brand-border)' },
            ].map(({ label, value, color, bg, border }) => (
              <div key={label} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 8, padding: '0.65rem 0.5rem', textAlign: 'center' }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 700, color }}>{value}</div>
                <div style={{ fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-tertiary)', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── ATS methodology note ─────────────────────────── */}
      <div style={{ display: 'flex', gap: '0.6rem', padding: '0.875rem 1rem', background: 'var(--info-light)', border: '1px solid var(--info-border)', borderRadius: 8 }}>
        <Info style={{ width: 15, height: 15, color: 'var(--info)', flexShrink: 0, marginTop: 2 }} />
        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--text-primary)' }}>How this score was calculated:</strong>{' '}
          Final ATS Score = Skill Match <strong>({skillWeight}%)</strong> + Keyword Similarity <strong>({textWeight}%)</strong>.
          {extraction_note ? ` ${extraction_note}` : ''}
        </p>
      </div>

      {/* ── Score breakdown ──────────────────────────────── */}
      <Section title="Score Breakdown Details" defaultOpen={false}>
        <ScoreBar
          label="Skill Match Component"
          value={skillScore}
          weight={skillWeight}
          barColor="var(--success)"
          note={breakdown.skill_text}
        />
        <ScoreBar
          label="Keyword & Context Similarity"
          value={textScore}
          weight={textWeight}
          barColor="var(--brand)"
          note={breakdown.text_text}
        />
        {full_explanation && (
          <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-secondary)', borderRadius: 6, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.65, marginTop: '0.75rem' }}>
            {full_explanation}
          </div>
        )}
        {sections_found.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginTop: '0.75rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontWeight: 500 }}>Analysed sections:</span>
            {sections_found.map((s) => (
              <span key={s} className="badge-neutral">{s}</span>
            ))}
          </div>
        )}
      </Section>

      {/* ── Matched skills ───────────────────────────────── */}
      <Section title={`Matched Skills (${matched_skills.length})`}>
        {matched_skills.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {matched_skills.map((s) => <SkillBadge key={s} skill={s} variant="matched" />)}
          </div>
        ) : (
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', margin: 0 }}>
            No required skills from the job description were found in this resume.
          </p>
        )}
      </Section>

      {/* ── Missing skills ───────────────────────────────── */}
      <Section title={`Skills to Add (${missing_skills.length})`}>
        {missing_skills.length > 0 ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
              {missing_skills.map((s) => <SkillBadge key={s} skill={s} variant="missing" />)}
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', margin: 0, lineHeight: 1.5 }}>
              These skills appear in the job description but were not detected in the resume. Adding them (where applicable) would improve the match score.
            </p>
          </>
        ) : (
          <p style={{ color: 'var(--success)', fontSize: '0.875rem', margin: 0, fontWeight: 500 }}>
            All detected required skills are present in this resume.
          </p>
        )}
      </Section>

      {/* ── Extra skills ─────────────────────────────────── */}
      {extra_skills.length > 0 && (
        <Section title={`Additional Skills in Resume (${extra_skills.length})`} defaultOpen={false}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {extra_skills.map((s) => <SkillBadge key={s} skill={s} variant="extra" />)}
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', margin: '0.6rem 0 0 0' }}>
            These skills exist in the resume but are not listed in the job description.
          </p>
        </Section>
      )}

      {/* ── Recommendation ───────────────────────────────── */}
      {recommendation && (
        <div style={{ padding: '1.1rem 1.25rem', borderLeft: '4px solid var(--brand)', background: 'var(--card-bg)', border: `1px solid var(--border-color)`, borderLeftWidth: 4, borderLeftColor: 'var(--brand)', borderRadius: '0 8px 8px 0' }}>
          <h3 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
            Recommendation
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.65 }}>
            {recommendation}
          </p>
        </div>
      )}

    </div>
  );
}
