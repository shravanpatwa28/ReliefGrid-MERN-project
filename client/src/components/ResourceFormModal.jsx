import { useState } from 'react';
import { X, Building2 } from 'lucide-react';
import { resourcesApi } from '../api/client';
import { RESOURCE_CATEGORIES } from '../utils/formatters';

export default function ResourceFormModal({ resource, onClose, onSaved }) {
  const isEditing = Boolean(resource);

  const [form, setForm] = useState({
    name: resource?.name || '',
    category: resource?.category || 'Shelter',
    zone: resource?.zone || '',
    address: resource?.address || '',
    unit: resource?.unit || 'beds',
    capacityTotal: String(resource?.capacityTotal ?? 50),
    capacityUsed: String(resource?.capacityUsed ?? 0),
    contactPhone: resource?.contactPhone || '',
    notes: resource?.notes || '',
    offline: resource?.status === 'Offline',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        zone: form.zone.trim(),
        address: form.address.trim(),
        unit: form.unit.trim() || 'units',
        capacityTotal: Number(form.capacityTotal),
        capacityUsed: Number(form.capacityUsed),
        contactPhone: form.contactPhone.trim(),
        notes: form.notes.trim(),
        offline: form.offline,
      };

      const res = isEditing
        ? await resourcesApi.update(resource._id, payload)
        : await resourcesApi.create(payload);

      onSaved(res.data, isEditing);
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save relief resource hub');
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
        aria-label={isEditing ? 'Edit Relief Resource Hub' : 'Create Relief Resource Hub'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Building2 size={20} className="text-blue" />
            <h2>{isEditing ? 'Edit Relief Hub' : 'Add Relief Hub / Shelter'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-stack">
            <label className="field">
              <span>Hub Name *</span>
              <input
                type="text"
                className="input"
                required
                minLength={2}
                placeholder="e.g. Central High School Shelter"
                value={form.name}
                onChange={handleChange('name')}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Category *</span>
                <select className="select" value={form.category} onChange={handleChange('category')}>
                  {RESOURCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Zone *</span>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="e.g. North Sector"
                  value={form.zone}
                  onChange={handleChange('zone')}
                />
              </label>
            </div>

            <label className="field">
              <span>Street Address *</span>
              <input
                type="text"
                className="input"
                required
                placeholder="e.g. 42 Riverfront Avenue"
                value={form.address}
                onChange={handleChange('address')}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Unit Label *</span>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="beds, kits, boats..."
                  value={form.unit}
                  onChange={handleChange('unit')}
                />
              </label>

              <label className="field">
                <span>Total Capacity *</span>
                <input
                  type="number"
                  className="input"
                  required
                  min={1}
                  value={form.capacityTotal}
                  onChange={handleChange('capacityTotal')}
                />
              </label>

              <label className="field">
                <span>Currently Used *</span>
                <input
                  type="number"
                  className="input"
                  required
                  min={0}
                  value={form.capacityUsed}
                  onChange={handleChange('capacityUsed')}
                />
              </label>
            </div>

            <label className="field">
              <span>Hub Contact Phone</span>
              <input
                type="text"
                className="input"
                placeholder="+91-98001-00000"
                value={form.contactPhone}
                onChange={handleChange('contactPhone')}
              />
            </label>

            <label className="field">
              <span>Operational Notes</span>
              <textarea
                className="textarea"
                rows={2}
                placeholder="Generator status, accessibility, staging rules..."
                value={form.notes}
                onChange={handleChange('notes')}
              />
            </label>

            <label className="checkbox-row">
              <input type="checkbox" checked={form.offline} onChange={handleChange('offline')} />
              <span>Mark hub as Offline (blocks new dispatches until re-enabled)</span>
            </label>

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Hub'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
