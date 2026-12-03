import React from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import Button from '@/components/ui/Button';

const NEPALI_MONTHS = [
  "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", 
  "Kartik", "Mangshir", "Poush", "Magh", "Falgun", "Chaitra"
];

const FISCAL_YEARS = [
  "2078/79", "2079/80", "2080/81", "2081/82", "2082/83", "2083/84"
];

/**
 * AcademicYearForm component for creating and updating Academic Sessions.
 */
const AcademicYearForm = ({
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
          {/* ROW 1: Name, Description, Order, Status */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 0.8fr 0.7fr', gap: '15px', alignItems: 'end' }}>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Name<span className="req">*</span>
              </label>
              <input 
                type="text" 
                required 
                placeholder="Academic Year Name" 
                value={form.year_name}
                onChange={e => setForm({ ...form, year_name: e.target.value })} 
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Description
              </label>
              <input 
                type="text" 
                placeholder="Remarks..." 
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })} 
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
            <div className="form-group" style={{ margin: 0, paddingBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap', cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={e => setForm({ ...form, is_active: e.target.checked })}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <span>Is Running</span>
              </label>
            </div>
          </div>

          {/* ROW 2: Start Month, End Month, Start Date, End Date, Fiscal Year */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '15px', marginTop: '15px' }}>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Start Month<span className="req">*</span>
              </label>
              <SearchableSelect 
                options={NEPALI_MONTHS}
                value={form.start_month}
                onChange={val => setForm({ ...form, start_month: val })}
                placeholder="Select Month"
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                End Month<span className="req">*</span>
              </label>
              <SearchableSelect 
                options={NEPALI_MONTHS}
                value={form.end_month}
                onChange={val => setForm({ ...form, end_month: val })}
                placeholder="Select Month"
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Start Date<span className="req">*</span>
              </label>
              <NepaliDatePicker 
                value={form.start_date} 
                onChange={val => setForm({ ...form, start_date: val })} 
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                End Date<span className="req">*</span>
              </label>
              <NepaliDatePicker 
                value={form.end_date} 
                onChange={val => setForm({ ...form, end_date: val })} 
              />
            </div>
            <div className="form-group">
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Fiscal Year
              </label>
              <SearchableSelect 
                options={FISCAL_YEARS}
                value={form.fiscal_year}
                onChange={val => setForm({ ...form, fiscal_year: val })}
                placeholder="e.g. 2081/82"
              />
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="form-btn-row" style={{ marginTop: '30px', justifyContent: 'center', gap: '12px' }}>
            <button 
              type="button" 
              className="btn btn-success"
              style={{ 
                minWidth: '110px',
                background: 'var(--success-green, #28a745)', 
                border: 'none' 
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

export default AcademicYearForm;
