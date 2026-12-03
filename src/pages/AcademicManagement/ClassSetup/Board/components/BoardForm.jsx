import React from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import Button from '@/components/ui/Button';

/**
 * BoardForm component for creating and updating Academic Boards.
 */
const BoardForm = ({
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 0.5fr', gap: '20px', alignItems: 'end' }}>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Name<span className="req">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Board Name"
                value={form.board_name}
                onChange={e => setForm({ ...form, board_name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Description
              </label>
              <textarea
                placeholder="Additional details..."
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                style={{
                  height: '34px',
                  padding: '6px 10px',
                  borderRadius: '4px',
                  border: '1px solid var(--gray-border)',
                  resize: 'none',
                  fontSize: '13.5px',
                  width: '100%',
                  fontFamily: 'inherit',
                }}
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Order No.
              </label>
              <input
                type="number"
                value={form.order_no}
                onChange={e => setForm({ ...form, order_no: e.target.value })}
              />
            </div>
          </div>

          <div className="form-btn-row" style={{ marginTop: '30px', justifyContent: 'center', gap: '12px' }}>
            <button
              type="button"
              className="btn btn-success"
              style={{
                minWidth: '110px',
                background: 'var(--success-green, #28a745)',
                border: 'none',
              }}
              onClick={onCancel}
            >
              Back to List
            </button>
            <Button
              type="button"
              variant="outline"
              style={{ minWidth: '110px' }}
              onClick={onReset}
            >
              Reset
            </Button>
            <Button
              type="submit"
              variant="primary"
              style={{ minWidth: '110px' }}
            >
              {editIndex !== null ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BoardForm;
