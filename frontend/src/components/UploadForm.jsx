/**
 * components/UploadForm.jsx
 * Professional, clean file upload and text input form.
 */
import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-hot-toast';
import { Upload, FileText, X, AlertCircle } from 'lucide-react';
import { uploadResume, analyzeResume } from '../services/api';

const MAX_SIZE = 16 * 1024 * 1024; // 16MB
const ACCEPTED = { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] };

export default function UploadForm({ onResult, onLoading }) {
  const [file, setFile]             = useState(null);
  const [candidateName, setCandidateName] = useState('');
  const [jobTitle, setJobTitle]     = useState('');
  const [jobDesc, setJobDesc]       = useState('');
  const [error, setError]           = useState('');

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length) {
      const reason = rejected[0].errors[0]?.message || 'Invalid file';
      setError(`Upload rejected: ${reason}`);
      return;
    }
    if (accepted.length) {
      setFile(accepted[0]);
      setError('');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxSize: MAX_SIZE,
    maxFiles: 1,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate candidate name
    if (!candidateName.trim()) { 
      setError('Please enter the candidate name.'); 
      return; 
    }
    if (!file) { setError('Please upload a resume file (PDF or DOCX).'); return; }
    if (!jobDesc.trim()) { setError('Please enter a job description.'); return; }
    if (jobDesc.trim().length < 50) { setError('Job description must be at least 50 characters.'); return; }

    try {
      onLoading(true);

      toast('Uploading resume...', { icon: '📄' });
      const uploadRes = await uploadResume(file, candidateName);
      const resumeId  = uploadRes.data?.resume_id;

      if (!resumeId) throw new Error('Upload failed — no resume ID returned.');
      
      toast('Analysing match...', { icon: '⏳' });
      const analysisRes = await analyzeResume({
        resume_id:       resumeId,
        job_description: jobDesc.trim(),
        job_title:       jobTitle.trim() || 'Untitled Role',
      });

      toast.success('Analysis complete');
      onResult(analysisRes.data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Something went wrong. Please check the backend connection.');
      toast.error('Analysis failed');
    } finally {
      onLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Error Banner */}
      {error && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '1rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca' }} className="animate-fade-in">
          <AlertCircle style={{ width: 18, height: 18, color: '#dc2626', marginTop: 2, flexShrink: 0 }} />
          <p style={{ color: '#991b1b', fontSize: '0.875rem', margin: 0 }}>{error}</p>
        </div>
      )}

      {/* Candidate Name */}
      <div>
        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
          Candidate Name <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <input
          type="text"
          value={candidateName}
          onChange={(e) => setCandidateName(e.target.value)}
          placeholder="e.g. John Doe"
          className="input-field"
        />
      </div>

      {/* File Dropzone */}
      <div>
        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
          Resume File <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <div
          {...getRootProps()}
          className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
            ${isDragActive ? 'dropzone-active' : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'}
            ${file ? 'border-green-300 bg-green-50' : ''}`}
        >
          <input {...getInputProps()} />

          {file ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
              <div style={{ width: 40, height: 40, borderRadius: 8, background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText style={{ width: 20, height: 20, color: '#16a34a' }} />
              </div>
              <div style={{ textAlign: 'left' }}>
                <p style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.875rem', margin: '0 0 0.25rem 0' }}>{file.name}</p>
                <p style={{ color: '#64748b', fontSize: '0.75rem', margin: 0 }}>{(file.size / 1024).toFixed(0)} KB</p>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                style={{ marginLeft: 'auto', padding: '0.5rem', background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                onMouseEnter={e => e.currentTarget.style.color = '#334155'}
                onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
              >
                <X style={{ width: 18, height: 18 }} />
              </button>
            </div>
          ) : (
            <div>
              <div style={{ width: 48, height: 48, margin: '0 auto 1rem', borderRadius: 8, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Upload style={{ width: 20, height: 20, color: isDragActive ? '#2563eb' : '#64748b' }} className={isDragActive ? 'animate-bounce' : ''} />
              </div>
              <p style={{ fontWeight: 600, color: '#334155', fontSize: '0.875rem', margin: '0 0 0.25rem 0' }}>
                {isDragActive ? 'Drop file here' : 'Click to upload or drag and drop'}
              </p>
              <p style={{ color: '#94a3b8', fontSize: '0.75rem', margin: 0 }}>PDF or DOCX (max 16MB)</p>
            </div>
          )}
        </div>
      </div>

      {/* Job Title */}
      <div>
        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
          Target Role <span style={{ fontWeight: 400, color: '#94a3b8' }}>(optional)</span>
        </label>
        <input
          type="text"
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          placeholder="e.g. Senior Frontend Engineer"
          className="input-field"
        />
      </div>

      {/* Job Description */}
      <div>
        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
          Job Description <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <textarea
          value={jobDesc}
          onChange={(e) => setJobDesc(e.target.value)}
          placeholder="Paste the requirements, responsibilities, and required skills..."
          rows={7}
          className="input-field"
          style={{ resize: 'vertical', minHeight: '120px' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: jobDesc.length > 0 && jobDesc.length < 50 ? '#dc2626' : '#94a3b8' }}>
            {jobDesc.length < 50 ? `Requires ${50 - jobDesc.length} more characters` : `${jobDesc.length} characters`}
          </span>
        </div>
      </div>

      {/* Submit */}
      <button type="submit" className="btn-primary" style={{ padding: '0.875rem', fontSize: '1rem', marginTop: '0.5rem' }}>
        Analyse Match
      </button>
    </form>
  );
}
