import React from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import Button from '@/components/ui/Button';

/**
 * SectionForm component for creating and updating Academic Sections.
 */
const SectionForm = ({
  form,
  setForm,
  editIndex,
  onSave,
  onCancel,
  onReset,
}) => {
  return (
    <div className="module-container">
      <ClassSetupTabs />
      <div className="form-section">
        <form onSubmit={onSave}>
          <div className="form-row">
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Name<span className="req">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Description
              </label>
              <input
                type="text"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ maxWidth: 160 }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Order No.
              </label>
              <input
                type="number"
                value={form.orderNo}
                onChange={e => setForm({ ...form, orderNo: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 20 }}>
              <input
                type="checkbox"
                id="sec-is-running"
                checked={form.isRunning}
                onChange={e => setForm({ ...form, isRunning: e.target.checked })}
              />
              <label htmlFor="sec-is-running" style={{ margin: 0, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                IsActive
              </label>
            </div>
          </div>

          <div className="form-btn-row">
            <button
              type="button"
              className="btn btn-success"
              onClick={onCancel}
            >
              Back To List
            </button>
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
            >
              Reset
            </Button>
            <Button type="submit" variant="primary">
              {editIndex !== null ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SectionForm;
