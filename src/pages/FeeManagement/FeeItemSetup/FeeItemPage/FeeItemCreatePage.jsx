import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { apiClient } from '@/utils/apiClient';

const TABS = [
  { label: 'FEE ITEM', path: '/fee-management/fee-item' },
  { label: 'GROUPWISE FEE ITEM', path: '/fee-management/fee-item' }
];

const MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
  'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
  'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const HEAD_FOR_OPTIONS = [
  'General Fees',
  'Hostel Fee',
  'Canteen Fee',
  'Library Fee',
  'Transport Fee',
  'Day Boarders Fee',
  'ECA Fee',
  'Admission Fee',
  'Examination Fee',
  'Miscellaneous Fee'
];

const initialForm = {
  feeHeadName: '',
  printName: '',
  code: '',
  headFor: 'General Fees',
  ledgerId: '',
  productTag: '',
  applyTax: 'No',
  taxRate: '',
  orderNo: '',
  oneTime: false,
  newStudents: false,
  oldStudents: false,
  hostelOnly: false,
  transportOnly: false,
  fixedStudent: false,
  isExtraFee: false,
  securityDeposit: false,
  scholarshipApplicable: false,
  applyFine: false,
  notApplicableHostel: false,
  notApplicableTransport: false,
  allMonths: false,
  selectedMonths: [],
  isActive: true
};

const FeeItemCreatePage = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // present when editing
  const isEditMode = Boolean(id);

  const [form, setForm] = useState(initialForm);
  const [loadingItem, setLoadingItem] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState('');

  const [ledgers, setLedgers] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);

  // ── Alert modal state ────────────────────────────────────────────────────
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '', onCloseExtra: null });
  const showAlert = (type, title, message, onCloseExtra = null) =>
    setAlertModal({ show: true, type, title, message, onCloseExtra });
  const closeAlert = () => {
    const extra = alertModal.onCloseExtra;
    setAlertModal((prev) => ({ ...prev, show: false, onCloseExtra: null }));
    if (extra) extra();
  };

  // ── Fetch the ledger list used by the fee item Ledger field ───────────────
  useEffect(() => {
    setLoadingDropdowns(true);
    apiClient.get('/api/ledgers')
      .then((ledgersData) => {
        setLedgers(Array.isArray(ledgersData) ? ledgersData : []);
      })
      .catch((err) => {
        console.error('Error loading dropdown lists:', err);
        setLedgers([]);
      })
      .finally(() => setLoadingDropdowns(false));
  }, []);

  // ── Fetch next order no (create mode) or existing item (edit mode) ──────────
  useEffect(() => {
    if (isEditMode) {
      // Load existing fee item for editing
      setLoadingItem(true);
      apiClient.get(`/api/fee-items/${id}`)
        .then((item) => {
          setForm({
            feeHeadName: item.fee_head_name || '',
            printName: item.print_name || '',
            code: item.code || '',
            headFor: item.head_for || 'General Fees',
            ledgerId: item.ledger_id ? String(item.ledger_id) : '',
            productTag: item.product_tag || '',
            applyTax: item.apply_tax ? 'Yes' : 'No',
            taxRate: item.tax_rate != null ? String(item.tax_rate) : '',
            orderNo: String(item.order_no || ''),
            oneTime: Boolean(item.one_time),
            newStudents: Boolean(item.new_students),
            oldStudents: Boolean(item.old_students),
            hostelOnly: Boolean(item.hostel_only),
            transportOnly: Boolean(item.transport_only),
            fixedStudent: Boolean(item.fixed_student),
            isExtraFee: Boolean(item.is_extra_fee),
            securityDeposit: Boolean(item.security_deposit),
            scholarshipApplicable: Boolean(item.scholarship_applicable),
            applyFine: Boolean(item.apply_fine),
            notApplicableHostel: Boolean(item.not_applicable_hostel),
            notApplicableTransport: Boolean(item.not_applicable_transport),
            allMonths: Boolean(item.all_months),
            selectedMonths: Array.isArray(item.selected_months) ? item.selected_months : [],
            isActive: item.is_active === undefined ? true : Boolean(item.is_active)
          });
        })
        .catch((err) => setPageError(err.message))
        .finally(() => setLoadingItem(false));
    } else {
      // Fetch next available order number from backend
      apiClient.get('/api/fee-items')
        .then((data) => {
          const items = Array.isArray(data) ? data : [];
          const maxOrder = items.reduce((max, item) => Math.max(max, item.order_no || 0), 0);
          setForm((prev) => ({ ...prev, orderNo: String(maxOrder + 1) }));
        })
        .catch(() => {
          // Fall back to 1 if fetch fails
          setForm((prev) => ({ ...prev, orderNo: '1' }));
        });
    }
  }, [id, isEditMode]);

  const toggleMonth = (month) => {
    setForm((prev) => {
      const selectedMonths = prev.selectedMonths.includes(month)
        ? prev.selectedMonths.filter((m) => m !== month)
        : [...prev.selectedMonths, month];
      return { ...prev, selectedMonths };
    });
  };

  const handleAllMonths = () => {
    setForm((prev) => ({
      ...prev,
      allMonths: !prev.allMonths,
      selectedMonths: !prev.allMonths ? MONTHS : []
    }));
  };

  const handleChange = (field, value) => {
    setForm((prev) => {
      if (field === 'applyTax' && value === 'No') {
        return { ...prev, applyTax: value, taxRate: '' };
      }
      return { ...prev, [field]: value };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();

    // ── Client-side validation ──────────────────────────────────────────────
    if (!form.feeHeadName.trim()) {
      showAlert('danger', 'Validation Error', 'Fee Head Name is required.');
      return;
    }
    if (form.applyTax === 'Yes' && (form.taxRate === '' || isNaN(Number(form.taxRate)))) {
      showAlert('danger', 'Validation Error', 'Please enter a valid Tax Rate when Apply Tax is Yes.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fee_head_name: form.feeHeadName.trim(),
        print_name: form.printName.trim() || null,
        code: form.code.trim() || null,
        head_for: form.headFor,
        ledger_id: form.ledgerId ? Number(form.ledgerId) : null,
        product_tag: form.productTag || null,
        voucher_id: null,
        apply_tax: form.applyTax === 'Yes',
        tax_rate: form.applyTax === 'Yes' ? Number(form.taxRate) : null,
        order_no: form.orderNo ? Number(form.orderNo) : null,
        one_time: form.oneTime,
        new_students: form.newStudents,
        old_students: form.oldStudents,
        hostel_only: form.hostelOnly,
        transport_only: form.transportOnly,
        fixed_student: form.fixedStudent,
        is_extra_fee: form.isExtraFee,
        security_deposit: form.securityDeposit,
        scholarship_applicable: form.scholarshipApplicable,
        apply_fine: form.applyFine,
        not_applicable_hostel: form.notApplicableHostel,
        not_applicable_transport: form.notApplicableTransport,
        all_months: form.allMonths,
        selected_months: form.selectedMonths,
        is_active: form.isActive
      };

      if (isEditMode) {
        await apiClient.put(`/api/fee-items/${id}`, payload);
      } else {
        await apiClient.post('/api/fee-items', payload);
      }

      showAlert(
        'success',
        isEditMode ? 'Updated!' : 'Saved!',
        isEditMode ? 'Fee item updated successfully.' : 'Fee item saved successfully.',
        () => navigate('/fee-management/fee-item')
      );
    } catch (error) {
      console.error('Error saving fee item:', error);
      showAlert('danger', 'Save Failed', error.message || 'Failed to save fee item.');
    } finally {
      setSaving(false);
    }
  };

  const ledgerOptions = ledgers.map((l) => ({ value: String(l.id), label: `${l.name} (${l.code})` }));
  const selectedLedger = ledgers.find((l) => String(l.id) === String(form.ledgerId));
  const ledgerGroupName = selectedLedger ? selectedLedger.group_name : '—';

  if (loadingItem) {
    return (
      <div className="module-container">
        <Spinner container text="Loading fee item…" />
      </div>
    );
  }

  return (
    <div className="module-container">
      {/* Alert Modal */}
      <AlertModal
        show={alertModal.show}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={closeAlert}
      />

      <div className="tab-nav" style={{ marginBottom: '20px' }}>
        {TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            className={`tab-nav-link${tab.label === 'FEE ITEM' ? ' active' : ''}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {pageError && (
        <div style={{ color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '10px 14px', marginBottom: '16px', fontSize: '14px' }}>
          {pageError}
        </div>
      )}

      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
            <div className="form-group" style={{ flex: '1.4' }}>
              <label>Fee Head Name<span className="req">*</span></label>
              <input
                type="text"
                value={form.feeHeadName}
                onChange={(e) => handleChange('feeHeadName', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label>Print Name</label>
              <input
                type="text"
                value={form.printName}
                onChange={(e) => handleChange('printName', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label>Code</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => handleChange('code', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label>Head<span className="req">*</span></label>
              <SearchableSelect
                options={HEAD_FOR_OPTIONS.map((option) => ({ value: option, label: option }))}
                value={form.headFor}
                onChange={(value) => handleChange('headFor', value)}
                placeholder="Select Head"
              />
            </div>
          </div>

          <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
            <div className="form-group" style={{ flex: '1.2' }}>
              <label>Ledger<span className="req">*</span></label>
              <SearchableSelect
                options={ledgerOptions}
                value={form.ledgerId}
                onChange={(value) => handleChange('ledgerId', value)}
                placeholder={loadingDropdowns ? 'Loading…' : '** Select Ledger **'}
                disabled={loadingDropdowns}
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label>Ledger Group (Read Only)</label>
              <input
                type="text"
                value={ledgerGroupName}
                readOnly
                disabled
                style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b', fontWeight: 500 }}
              />
            </div>
            <div className="form-group" style={{ flex: '1.2' }}>
              <label>Product Tag</label>
              <SearchableSelect
                options={[{ value: '', label: '** Product Tag Not Defined **' }]}
                value={form.productTag}
                onChange={(value) => handleChange('productTag', value)}
                placeholder="** Product Tag Not Defined **"
                disabled={loadingDropdowns}
                hideSearch
              />
            </div>
            <div className="form-group" style={{ flex: '0.8' }}>
              <label>Apply Tax</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px' }}>
                {['Yes', 'No'].map((value) => (
                  <label key={value} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="applyTax"
                      value={value}
                      checked={form.applyTax === value}
                      onChange={(e) => handleChange('applyTax', e.target.value)}
                    />
                    <span>{value}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="form-group" style={{ flex: '0.8' }}>
              <label>Tax Rate</label>
              <input
                type="number"
                value={form.taxRate}
                onChange={(e) => handleChange('taxRate', e.target.value)}
                disabled={form.applyTax === 'No'}
                readOnly={form.applyTax === 'No'}
                onKeyDown={(e) => {
                  if (form.applyTax === 'No') {
                    e.preventDefault();
                  }
                }}
                style={form.applyTax === 'No' ? { background: '#f8fafc', cursor: 'not-allowed' } : {}}
              />
            </div>
            <div className="form-group" style={{ flex: '0.8' }}>
              <label>Order No.</label>
              <input
                type="number"
                value={form.orderNo}
                onChange={(e) => handleChange('orderNo', e.target.value)}
                min="1"
                style={{ background: '#fff' }}
              />
            </div>
          </div>

          <div className="form-row" style={{ gap: '15px', marginBottom: '16px', flexWrap: 'wrap' }}>
            {[
              { label: 'One Time Applicable', field: 'oneTime' },
              { label: 'Only For Transport', field: 'transportOnly' },
              { label: 'Scholarship Applicable', field: 'scholarshipApplicable' },
              { label: 'Only For New Students', field: 'newStudents' },
              { label: 'Only For Fixed Student', field: 'fixedStudent' },
              { label: 'Apply Fine', field: 'applyFine' },
              { label: 'Only For Old Students', field: 'oldStudents' },
              { label: 'Is Extra Fee', field: 'isExtraFee' },
              { label: 'Not Applicable For Hostel', field: 'notApplicableHostel' },
              { label: 'Only For Hostel', field: 'hostelOnly' },
              { label: 'Is Security Deposit Fee', field: 'securityDeposit' },
              { label: 'Not Applicable For Transport', field: 'notApplicableTransport' }
            ].map((item) => (
              <label key={item.field} style={{ flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', minWidth: '220px' }}>
                <input
                  type="checkbox"
                  checked={form[item.field]}
                  onChange={(e) => handleChange(item.field, e.target.checked)}
                />
                <span style={{ fontSize: '13px', color: '#334155' }}>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="form-row" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ flex: 1 }}></div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => handleChange('isActive', e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              <span style={{ fontSize: '13px', color: '#1f2937', fontWeight: 'bold' }}>Is Active</span>
            </label>
          </div>

          <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', background: '#f8fafc', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div style={{ fontWeight: 700, color: '#15803d' }}>Months Name</div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.allMonths}
                  onChange={handleAllMonths}
                />
                <span style={{ fontSize: '13px', color: '#334155' }}>For All Month</span>
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
              {MONTHS.map((month) => (
                <label key={month} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '8px 10px', borderRadius: '6px', background: '#fff', border: '1px solid #e2e8f0' }}>
                  <input
                    type="checkbox"
                    checked={form.selectedMonths.includes(month)}
                    onChange={() => toggleMonth(month)}
                  />
                  <span style={{ fontSize: '13px', color: '#334155' }}>{month}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-btn-row">
            <button type="button" className="btn btn-success" onClick={() => navigate('/fee-management/fee-item')}>
              Back to List
            </button>
            <Button type="button" variant="outline" onClick={() => setForm(initialForm)}>
              Reset
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? (isEditMode ? 'Updating…' : 'Saving…') : (isEditMode ? 'Update' : 'Save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FeeItemCreatePage;
