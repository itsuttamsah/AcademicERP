import React from 'react';
import Button from '@/components/ui/Button';

/**
 * SubjectForm component for creating and updating Academic Subjects.
 */
const SubjectForm = ({
  form,
  setForm,
  editSubject,
  saving,
  onSave,
  onCancel,
  onReset,
}) => {
  return (
    <div className="module-container">
      <div className="form-section">
        <form onSubmit={onSave}>
          <div className="form-row">
            <div className="form-group" style={{ flex: 2 }}>
              <label>
                Subject Name <span style={{ color: 'red' }}>*</span>
              </label>
              <input
                type="text"
                value={form.subject_name}
                onChange={e =>
                  setForm({ ...form, subject_name: e.target.value })
                }
                placeholder="e.g. English, Mathematics"
                required
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Subject Code</label>
              <input
                type="text"
                value={form.subject_code}
                onChange={e =>
                  setForm({ ...form, subject_code: e.target.value })
                }
                placeholder="e.g. 101, MATH"
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Code TH</label>
              <input
                type="text"
                value={form.code_th}
                onChange={e =>
                  setForm({ ...form, code_th: e.target.value })
                }
                placeholder="e.g. ENG-TH"
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Code PR</label>
              <input
                type="text"
                value={form.code_pr}
                onChange={e =>
                  setForm({ ...form, code_pr: e.target.value })
                }
                placeholder="e.g. ENG-PR"
              />
            </div>
          </div>

          <div className="form-check" style={{ marginBottom: '20px' }}>
            <input
              type="checkbox"
              id="is_eca"
              checked={form.is_eca}
              onChange={e => setForm({ ...form, is_eca: e.target.checked })}
            />
            <label htmlFor="is_eca">
              Is E.C.A. Subject (Extra Curricular Activities)
            </label>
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
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editSubject ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SubjectForm;
