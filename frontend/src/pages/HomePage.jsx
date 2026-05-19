/**
 * pages/HomePage.jsx
 * Landing page with animated hero, feature cards, and workflow steps.
 */
import { Link } from 'react-router-dom';
import {
  Brain, Upload, BarChart3, Zap, Shield, Clock, ArrowRight,
  FileText, Cpu, CheckCircle, Star, TrendingUp
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const FEATURES = [
  {
    icon: FileText,
    title: 'PDF & DOCX Parsing',
    desc: 'Automatically extracts text from any resume format using industry-grade parsers.',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: Cpu,
    title: 'NLP Skill Extraction',
    desc: 'Identifies 200+ technical and soft skills from resumes using intelligent pattern matching.',
    color: 'from-purple-500 to-pink-500',
  },
  {
    icon: TrendingUp,
    title: 'TF-IDF Similarity Scoring',
    desc: 'Computes cosine similarity between resume and job description for precise matching.',
    color: 'from-brand-500 to-accent-500',
  },
  {
    icon: BarChart3,
    title: 'Candidate Ranking',
    desc: 'Ranks all candidates by match score, making shortlisting effortless.',
    color: 'from-green-500 to-emerald-500',
  },
  {
    icon: Shield,
    title: 'Skill Gap Analysis',
    desc: 'Highlights missing skills so you can guide candidates or refine requirements.',
    color: 'from-orange-500 to-red-500',
  },
  {
    icon: Clock,
    title: 'Instant Results',
    desc: 'Get complete analysis in seconds — no waiting, no manual review required.',
    color: 'from-yellow-500 to-orange-500',
  },
];

const STEPS = [
  { num: '01', icon: Upload,   title: 'Upload Resume',   desc: 'Drag & drop a PDF or DOCX resume file.' },
  { num: '02', icon: FileText, title: 'Add Job Description', desc: 'Paste the full job description text.' },
  { num: '03', icon: Brain,    title: 'AI Analyses',     desc: 'NLP extracts skills and computes similarity.' },
  { num: '04', icon: BarChart3, title: 'View Results',   desc: 'See score, skill gaps, and recommendations.' },
];

const STATS = [
  { value: '200+', label: 'Skills Tracked' },
  { value: '99%',  label: 'Parse Accuracy' },
  { value: '<2s',  label: 'Analysis Time' },
  { value: '100%', label: 'Free to Use' },
];

export default function HomePage() {
  const { isDark } = useTheme();
  
  return (
    <div className="min-h-screen pt-16" style={{ background: 'var(--bg-primary)' }}>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden px-4 py-12 sm:py-16">
        <div className="relative max-w-4xl mx-auto">


          {/* Headline */}
          <h1 className="text-3xl sm:text-4xl font-bold leading-snug mb-3 text-center" style={{ color: 'var(--text-primary)' }}>
            Screen Resumes with
            <span className="text-blue-600 block">Artificial Intelligence</span>
          </h1>

          <p className="text-gray-600 text-sm sm:text-base max-w-2xl mx-auto mb-6 leading-relaxed text-center" style={{ color: 'var(--text-secondary)' }}>
            Upload resumes, paste job descriptions, and get instant AI-powered compatibility scores and skill analysis.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-2 justify-center items-center mb-8">
            <Link to="/upload" className="btn-primary text-xs px-5 py-2" id="hero-cta-primary">
              <Upload className="w-4 h-4" />
              Start Screening
            </Link>
            <Link to="/results" className="btn-secondary text-xs px-5 py-2" id="hero-cta-secondary">
              <BarChart3 className="w-4 h-4" />
              View Rankings
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl mx-auto">
            {STATS.map(({ value, label }) => (
              <div key={label} className="card text-center py-2 px-1">
                <div className="text-base font-bold text-blue-600">{value}</div>
                <div className="text-gray-500 text-xs mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────── */}
      <section className="px-4 py-10 max-w-6xl mx-auto" style={{ borderTop: `1px solid var(--border-color)` }}>
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Everything You Need for <span className="text-blue-600">Smart Hiring</span>
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto text-sm" style={{ color: 'var(--text-secondary)' }}>
            A complete AI-powered resume screening toolkit built with modern NLP techniques.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FEATURES.map(({ icon: Icon, title, desc, color }) => (
            <div key={title} className="bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md transition-shadow" style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{title}</h3>
                  <p className="text-gray-600 text-xs leading-relaxed mt-1" style={{ color: 'var(--text-secondary)' }}>{desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── How It Works ─────────────────────────────────────── */}
      <section className="px-4 py-10 max-w-5xl mx-auto" style={{ borderTop: `1px solid var(--border-color)` }}>
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            How It <span className="text-blue-600">Works</span>
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Four simple steps from upload to insight.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {STEPS.map(({ num, icon: Icon, title, desc }, i) => (
            <div key={num} className="relative">
              <div className="bg-white border border-gray-200 rounded-lg p-4 text-center" style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                <div className="text-xs font-mono text-blue-600 font-bold mb-2 tracking-widest" style={{ color: isDark ? '#93c5fd' : '#1d4ed8' }}>{num}</div>
                <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center mx-auto mb-2" style={{ background: isDark ? '#1e3a8a' : '#eff6ff' }}>
                  <Icon className="w-5 h-5 text-blue-600" style={{ color: isDark ? '#93c5fd' : '#1d4ed8' }} />
                </div>
                <h3 className="font-semibold mb-1 text-sm" style={{ color: 'var(--text-primary)' }}>{title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center mt-8">
          <Link to="/upload" className="btn-primary text-xs px-5 py-2 inline-flex" id="how-it-works-cta">
            <Brain className="w-4 h-4" />
            Try It Now — It's Free
          </Link>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="py-6 px-4 text-center mt-8" style={{ borderTop: `1px solid var(--border-color)`, background: 'var(--bg-secondary)' }}>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Built with Flask · React · TF-IDF · Cosine Similarity · SQLite
        </p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>AI-Based Resume Screening System · 2024</p>
      </footer>
    </div>
  );
}
