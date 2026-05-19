/**
 * components/LoadingOverlay.jsx
 * Full-screen loading overlay — dark/light mode aware.
 */
import { useEffect, useState } from 'react';
import { FileSearch } from 'lucide-react';

const STEPS = [
  'Extracting text from document…',
  'Parsing document structure…',
  'Detecting skills with NLP…',
  'Comparing with job requirements…',
  'Calculating ATS match score…',
];

export default function LoadingOverlay({ message = 'Analysing…', visible = true }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!visible) { setStep(0); return; }
    const interval = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1200);
    return () => clearInterval(interval);
  }, [visible]);

  if (!visible) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)',
    }}>
      <div className="card animate-fade-in" style={{ width: '100%', maxWidth: 380, textAlign: 'center', margin: '1rem', padding: '2.25rem 2rem' }}>
        <div style={{ width: 56, height: 56, margin: '0 auto 1.25rem', borderRadius: 14, background: 'var(--brand-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--brand-border)' }}>
          <FileSearch style={{ width: 28, height: 28, color: 'var(--brand)' }} className="animate-pulse" />
        </div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.4rem 0' }}>
          {message}
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem', margin: '0 0 1.5rem 0', minHeight: 20, transition: 'all 0.3s ease' }}>
          {STEPS[step]}
        </p>
        {/* Progress bar */}
        <div style={{ height: 6, background: 'var(--bg-tertiary)', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: 999, background: 'var(--brand)',
            width: `${((step + 1) / STEPS.length) * 100}%`,
            transition: 'width 1.2s cubic-bezier(0.4, 0, 0.2, 1)',
          }} />
        </div>
        {/* Step dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 5, marginTop: '0.875rem' }}>
          {STEPS.map((_, i) => (
            <span key={i} style={{
              width: 6, height: 6, borderRadius: '50%',
              background: i === step ? 'var(--brand)' : i < step ? 'var(--brand-border)' : 'var(--border-color)',
              transition: 'background 0.3s ease',
            }} />
          ))}
        </div>
      </div>
    </div>
  );
}
