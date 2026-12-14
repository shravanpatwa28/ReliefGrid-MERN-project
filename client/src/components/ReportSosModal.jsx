import { useState } from 'react';
import { X, Siren } from 'lucide-react';
import { incidentsApi } from '../api/client';
import { DISASTER_TYPES, INCIDENT_SEVERITIES } from '../utils/formatters';

const INITIAL_FORM = {
  title: '',
  description: '',
  disasterType: 'Flood',
  severity: 'High',
  zone: '',
  address: '',
  lat: '',
  lng: '',
  affectedCount: '10',
  reporterName: '',
  reporterContact: '',
};

export default function ReportSosModal({ zones = [], onClose, onCreated }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        disasterType: form.disasterType,
        severity: form.severity,
        affectedCount: Number(form.affectedCount),
        location: {
          zone: form.zone.trim(),
          address: form.address.trim(),
          ...(form.lat !== '' && form.lng !== ''
            ? { coordinates: { lat: Number(form.lat), lng: Number(form.lng) } }
            : {}),
        },
        reporter: {
          name: form.reporterName.trim(),
          contact: form.reporterContact.trim(),
        },
      };

      const res = await incidentsApi.create(payload);
      onCreated(res.data);
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to submit SOS report');
      if (err.details) {
        setFieldErrors(err.details);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Report SOS Emergency"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Siren size={20} className="text-red" />
            <h2>Submit SOS Incident Report</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lead">
            Public SOS intake immediately alerts the District Emergency Operations board for triage
            and shelter/resource dispatch.
          </p>

          {error && (
            <div className="alert alert-error">
              <div>{error}</div>
              {Object.keys(fieldErrors).length > 0 && (
                <ul className="error-list">
                  {Object.entries(fieldErrors).map(([field, msg]) => (
                    <li key={field}>
                      <strong>{field}:</strong> {msg}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <label className="field">
              <span>Incident Headline *</span>
              <input
                type="text"
                className="input"
                required
                minLength={4}
                maxLength={140}
                placeholder="e.g. Flash Flooding Along Riverbank Ward 4"
                value={form.title}
                onChange={handleChange('title')}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Disaster Type *</span>
                <select
                  className="select"
                  value={form.disasterType}
                  onChange={handleChange('disasterType')}
                >
                  {DISASTER_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Severity *</span>
                <select
                  className="select"
                  value={form.severity}
                  onChange={handleChange('severity')}
                >
                  {INCIDENT_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Est. Affected People *</span>
                <input
                  type="number"
                  className="input"
                  required
                  min={1}
                  max={1000000}
                  value={form.affectedCount}
                  onChange={handleChange('affectedCount')}
                />
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Operational Zone *</span>
                <input
                  type="text"
                  className="input"
                  list="known-zones"
                  required
                  placeholder="e.g. North Sector"
                  value={form.zone}
                  onChange={handleChange('zone')}
                />
                <datalist id="known-zones">
                  {zones.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
              </label>

              <label className="field">
                <span>Street / Landmark Address *</span>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="e.g. 14 Old Mill Crossing"
                  value={form.address}
                  onChange={handleChange('address')}
                />
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Latitude (optional)</span>
                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  className="input"
                  placeholder="19.124"
                  value={form.lat}
                  onChange={handleChange('lat')}
                />
              </label>

              <label className="field">
                <span>Longitude (optional)</span>
                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  className="input"
                  placeholder="72.889"
                  value={form.lng}
                  onChange={handleChange('lng')}
                />
              </label>
            </div>

            <label className="field">
              <span>Situation Details &amp; Immediate Needs *</span>
              <textarea
                className="textarea"
                rows={3}
                required
                minLength={10}
                maxLength={1500}
                placeholder="Describe road access, injuries, water levels, or priority equipment needed..."
                value={form.description}
                onChange={handleChange('description')}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Reporter Name *</span>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="Your name"
                  value={form.reporterName}
                  onChange={handleChange('reporterName')}
                />
              </label>

              <label className="field">
                <span>Contact Phone / Radio *</span>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="+91-98765-00000"
                  value={form.reporterContact}
                  onChange={handleChange('reporterContact')}
                />
              </label>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={submitting}>
                {submitting ? 'Submitting SOS...' : 'Submit Emergency Report'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
