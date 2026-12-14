import { useState } from 'react';
import { X, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal({ onClose, onSuccess }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'coordinator',
    organization: 'District Emergency Cell',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login({ email: form.email, password: form.password })
          : await register(form);
      onSuccess(`Signed in as ${user.name}`);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login({
        email: 'coordinator@reliefgrid.org',
        password: 'Relief@2026',
      });
      onSuccess(`Signed in as Demo Coordinator (${user.name})`);
      onClose();
    } catch (err) {
      setError(
        err.message ||
          'Demo account unavailable. Run "npm run seed" on the server or register a new account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Coordinator Authentication"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <ShieldCheck size={20} className="text-blue" />
            <h2>{mode === 'login' ? 'Coordinator Sign In' : 'Register Coordinator'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="demo-banner">
            <div>
              <strong>Quick Demo Access</strong>
              <p>Sign in with the seeded coordinator account to triage &amp; dispatch resources.</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDemoLogin}
              disabled={submitting}
            >
              <KeyRound size={14} />
              Demo Login
            </button>
          </div>

          <div className="segmented-tabs">
            <button
              type="button"
              className={`segmented-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`segmented-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-stack">
            {mode === 'register' && (
              <>
                <label className="field">
                  <span>Full Name</span>
                  <input
                    type="text"
                    className="input"
                    required
                    minLength={2}
                    placeholder="e.g. Aarav Mehta"
                    value={form.name}
                    onChange={handleChange('name')}
                  />
                </label>

                <div className="field-row">
                  <label className="field">
                    <span>Role</span>
                    <select className="select" value={form.role} onChange={handleChange('role')}>
                      <option value="coordinator">Coordinator</option>
                      <option value="responder">Field Responder</option>
                    </select>
                  </label>

                  <label className="field">
                    <span>Organization</span>
                    <input
                      type="text"
                      className="input"
                      placeholder="District EOC"
                      value={form.organization}
                      onChange={handleChange('organization')}
                    />
                  </label>
                </div>
              </>
            )}

            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                className="input"
                required
                placeholder="coordinator@reliefgrid.org"
                value={form.email}
                onChange={handleChange('email')}
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                className="input"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={form.password}
                onChange={handleChange('password')}
              />
            </label>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to Operations Console'
                : 'Create Coordinator Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
