/**
 * components/Navbar.jsx
 * Professional navigation bar — dark/light mode aware via CSS variables.
 */
import { Link, useLocation } from 'react-router-dom';
import { FileText, BarChart3, Upload, Home, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const navLinks = [
  { to: '/',        label: 'Home',    icon: Home },
  { to: '/upload',  label: 'Analyse', icon: Upload },
  { to: '/results', label: 'Rankings',icon: BarChart3 },
];

export default function Navbar() {
  const { pathname } = useLocation();
  const { isDark, toggleTheme } = useTheme();

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
      background: 'var(--nav-bg)',
      borderBottom: '1px solid var(--nav-border)',
      boxShadow: 'var(--nav-shadow)',
      transition: 'background 0.2s ease, border-color 0.2s ease',
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 }}>

        {/* Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', textDecoration: 'none' }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <FileText style={{ width: 17, height: 17, color: '#fff' }} />
          </div>
          <div style={{ display: 'none' }} className="sm:block">
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>ResumeScreen</div>
            <div style={{ fontSize: '0.62rem', color: 'var(--text-tertiary)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>ATS System</div>
          </div>
        </Link>

        {/* Nav Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          {navLinks.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== '/' && pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.375rem',
                  padding: '0.4rem 0.75rem', borderRadius: 7,
                  fontSize: '0.84rem', fontWeight: active ? 600 : 500,
                  textDecoration: 'none',
                  color: active ? 'var(--nav-active-text)' : 'var(--nav-link)',
                  background: active ? 'var(--nav-active-bg)' : 'transparent',
                  border: `1px solid ${active ? 'var(--nav-active-border)' : 'transparent'}`,
                  transition: 'all 0.15s ease',
                }}
              >
                <Icon style={{ width: 15, height: 15, flexShrink: 0 }} />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </div>

        {/* Right side: Status + Theme toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {/* System status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', padding: '0.3rem 0.6rem', borderRadius: 20, background: 'var(--success-light)', border: '1px solid var(--success-border)' }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
            <span className="hidden sm:inline" style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--success)' }}>Online</span>
          </div>

          {/* Dark/light toggle */}
          <button
            onClick={toggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 34, height: 34, borderRadius: 8, border: '1px solid var(--card-border)',
              background: 'var(--card-bg)', cursor: 'pointer',
              color: 'var(--text-secondary)', transition: 'all 0.15s ease',
            }}
          >
            {isDark
              ? <Sun  style={{ width: 16, height: 16 }} />
              : <Moon style={{ width: 16, height: 16 }} />
            }
          </button>
        </div>

      </div>
    </nav>
  );
}
