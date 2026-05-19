/**
 * components/ScoreGauge.jsx
 * Circular SVG score gauge — CSS-variable aware for dark/light mode.
 */
import { useEffect, useState } from 'react';

function getScoreStyle(score) {
  if (score >= 85) return { stroke: 'var(--success)', textColor: 'var(--success)' };
  if (score >= 70) return { stroke: 'var(--brand)',   textColor: 'var(--brand)' };
  if (score >= 50) return { stroke: 'var(--warning)', textColor: 'var(--warning)' };
  if (score >= 30) return { stroke: '#f97316',        textColor: '#f97316' };
  return             { stroke: 'var(--error)',   textColor: 'var(--error)' };
}

// Resolve a CSS variable to its current computed value for SVG fill/stroke
function resolveCSSVar(varStr, fallback = '#2563eb') {
  if (!varStr.startsWith('var(')) return varStr;
  try {
    const name = varStr.replace('var(', '').replace(')', '').trim();
    const val  = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  } catch {
    return fallback;
  }
}

export default function ScoreGauge({ score = 0, label = '', icon = '', size = 160 }) {
  const [animated, setAnimated] = useState(0);
  const radius       = (size / 2) - 16;
  const circumference = 2 * Math.PI * radius;
  const style        = getScoreStyle(score);

  useEffect(() => {
    const t = setTimeout(() => setAnimated(score), 80);
    return () => clearTimeout(t);
  }, [score]);

  // Resolve the CSS variable at render time so SVG gets a real colour
  const strokeColor = resolveCSSVar(style.stroke, '#2563eb');
  const textColor   = resolveCSSVar(style.textColor, '#2563eb');
  const dashOffset  = circumference - (animated / 100) * circumference;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Track */}
          <circle cx={size / 2} cy={size / 2} r={radius}
            fill="none" stroke="var(--bg-tertiary)" strokeWidth="12" />
          {/* Fill arc */}
          <circle cx={size / 2} cy={size / 2} r={radius}
            fill="none" stroke={strokeColor} strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="circle-progress"
          />
          {/* Score number */}
          <text x="50%" y="44%" textAnchor="middle" dominantBaseline="middle"
            fill={textColor} fontSize={size * 0.22} fontWeight="700"
            fontFamily="Inter, system-ui, sans-serif">
            {Math.round(animated)}%
          </text>
          {/* Sub-label */}
          <text x="50%" y="63%" textAnchor="middle" dominantBaseline="middle"
            fill="var(--text-tertiary)" fontSize={size * 0.075}
            fontFamily="Inter, system-ui, sans-serif" fontWeight="500">
            MATCH SCORE
          </text>
        </svg>
      </div>

      {label && (
        <div style={{ textAlign: 'center' }}>
          <span style={{
            display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: 20,
            fontSize: '0.78rem', fontWeight: 600,
            color: textColor,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
          }}>
            {icon} {label}
          </span>
        </div>
      )}
    </div>
  );
}
