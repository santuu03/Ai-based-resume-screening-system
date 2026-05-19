/**
 * App.jsx — Root router with Navbar, Toaster, and all routes.
 */
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import Navbar      from './components/Navbar';
import HomePage    from './pages/HomePage';
import UploadPage  from './pages/UploadPage';
import ResultsPage from './pages/ResultsPage';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background:   '#ffffff',
              color:        '#1e293b',
              border:       '1px solid #e2e8f0',
              borderRadius: '8px',
              fontSize:     '14px',
              boxShadow:    '0 4px 12px rgba(0,0,0,0.1)',
            },
            success: { iconTheme: { primary: '#22c55e', secondary: '#ffffff' } },
            error:   { iconTheme: { primary: '#ef4444', secondary: '#ffffff' } },
          }}
        />

        <Navbar />

        <main style={{ background: 'var(--bg-primary)' }}>
          <Routes>
            <Route path="/"            element={<HomePage />} />
            <Route path="/upload"      element={<UploadPage />} />
            <Route path="/results"     element={<ResultsPage />} />
            <Route path="/results/:id" element={<ResultsPage />} />
            {/* Fallback */}
            <Route path="*" element={
              <div className="min-h-screen pt-32 flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
                <div className="card text-center max-w-md">
                  <div className="text-6xl mb-4">🤖</div>
                  <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>404 — Not Found</h1>
                  <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>This page doesn't exist in the system.</p>
                  <a href="/" className="btn-primary justify-center">Go Home</a>
                </div>
              </div>
            } />
          </Routes>
        </main>
      </BrowserRouter>
    </ThemeProvider>
  );
}
