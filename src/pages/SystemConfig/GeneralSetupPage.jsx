import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSchedule } from '../../context/ScheduleContext';
import NepaliDatePicker from '../../components/NepaliDatePicker';
import API_URL, { resolveAssetUrl } from '../../config/api';
import { RotateCcw, UserCircle, Image as ImageIcon, FileText } from 'lucide-react';
import SearchableSelect from '../../components/SearchableSelect';
import AlertModal from '../../components/AlertModal';
import Button from '../../components/ui/Button';

const initialForm = {
  // Company Details
  name: '',
  displayName: '',
  address: '',
  state: '',
  country: 'Nepal',
  zipCode: '',
  registration_no: '',
  reg_prefix: '',
  reg_start: 1,
  pan_vat: '',
  phone: '',
  faxNo: '',
  email: '',
  website: '',
  apiUrl: '',
  established_date: '',
  affiliatedTo: '',
  slogan: '',

  // General Configuration
  base_date_style: 'B.S.',
  date_format: 'DD-MM-YYYY',
  date_separator: '/',
  print_preview_as: 'Modal Dialog',
  no_of_copies: 1,
  cancel_voucher_days: 0,
  
  // Flags (Yes/No)
  hide_page_header: 'No',
  hide_page_footer: 'No',
  hide_company_name: 'No',
  hide_company_address: 'No',
  hide_report_name: 'No',
  hide_print_date: 'No',
  hide_page_no: 'No',
  store_list_state: 'No',
  store_screen_capture: 'No',
  print_date_with_time: 'Yes'
};

const RadioGroup = ({ label, name, value, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
      {label}
    </label>
    <div style={{ display: 'flex', gap: '16px' }}>
      {['Yes', 'No'].map(opt => (
        <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#1e293b', fontWeight: '500' }}>
          <input
            type="radio"
            name={name}
            value={opt}
            checked={value === opt}
            onChange={(e) => onChange(name, e.target.value)}
            style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }}
          />
          {opt}
        </label>
      ))}
    </div>
  </div>
);

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: '13px',
    fontWeight: '700',
    color: 'var(--primary)',
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
    paddingBottom: '10px',
    borderBottom: '2px solid var(--primary)',
    marginBottom: '20px',
    marginTop: '8px'
  }}>
    {children}
  </div>
);

const GeneralSetupPage = () => {
  const { schoolInfo, setSchoolInfo } = useSchedule();
  const [form, setForm] = useState({ ...initialForm, ...schoolInfo });
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  
  const location = useLocation();
  const isCompanyView = location.pathname.includes('/company');
  const isInfoView    = location.pathname.includes('/info');
  const isConfigView  = location.pathname.includes('/config');

  // Fetch directly from API on mount
  useEffect(() => {
    const fetchSchoolInfo = async () => {
      try {
        const token = localStorage.getItem('erp_token');
        if (!token) return;
        const res = await fetch(`${API_URL}/api/config/school_info`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
          const data = await res.json();
          if (data && Object.keys(data).length > 0) {
            setForm({ ...initialForm, ...data });
            setSchoolInfo(data);
          }
        }
      } catch (err) {
        console.error('Failed to load school info:', err);
      }
    };
    fetchSchoolInfo();
  }, []);

  const handleInputChange = (name, value) => {
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', type);
      const res = await fetch(`${API_URL}/api/config/upload-image`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        const data = await res.json();
        const updatedInfo = { ...schoolInfo, [type]: data.url };
        const updatedForm = { ...form, [type]: data.url };
        setSchoolInfo(updatedInfo);
        setForm(updatedForm);
        await handleSave(null, updatedForm, false);
      }
    } catch (err) {
      console.error('Image upload failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageRemove = async (type) => {
    try {
      setLoading(true);
      const updatedInfo = { ...schoolInfo, [type]: '' };
      const updatedForm = { ...form, [type]: '' };
      setSchoolInfo(updatedInfo);
      setForm(updatedForm);
      await handleSave(null, updatedForm, false);
      setModal({
        show: true,
        title: 'Removed',
        message: 'Image has been removed successfully.',
        type: 'success'
      });
    } catch (err) {
      console.error('Image removal failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e, formDataToSave = form, showSuccess = true) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/config/school_info`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(formDataToSave)
      });
      
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        setSchoolInfo(formDataToSave);
        if (showSuccess) {
          setModal({
            show: true,
            title: 'Settings Updated',
            message: 'System settings have been updated successfully.',
            type: 'success'
          });
        }
      } else {
        throw new Error("Failed to save");
      }
    } catch (err) {
      if (showSuccess) {
        setModal({
          show: true,
          title: 'Save Failed',
          message: 'Could not sync settings to database. Please try again.',
          type: 'danger'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="module-container">
      <div className="form-section" style={{ maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
        <form onSubmit={handleSave}>

          {/* ═══════════ COMPANY DETAILS ═══════════ */}
          {isCompanyView && (
            <>
              <SectionTitle>Company Details</SectionTitle>

              {/* Row 1 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Name</label>
                  <input type="text" value={form.name}
                    onChange={e => handleInputChange('name', e.target.value)}
                    placeholder="Full Company Name" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Display Name</label>
                  <input type="text" value={form.displayName}
                    onChange={e => handleInputChange('displayName', e.target.value)}
                    placeholder="Short Name" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Address</label>
                  <input type="text" value={form.address}
                    onChange={e => handleInputChange('address', e.target.value)}
                    placeholder="Location" />
                </div>
              </div>

              {/* Row 2 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>State</label>
                  <input type="text" value={form.state}
                    onChange={e => handleInputChange('state', e.target.value)}
                    placeholder="Provide State" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Country</label>
                  <SearchableSelect
                    options={['Nepal', 'India', 'USA', 'UK', 'Australia']}
                    value={form.country}
                    onChange={v => handleInputChange('country', v)}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Zip Code</label>
                  <input type="text" value={form.zipCode}
                    onChange={e => handleInputChange('zipCode', e.target.value)}
                    placeholder="Zip Code" />
                </div>
              </div>

              {/* Row 3 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Regd No.</label>
                  <input type="text" value={form.registration_no}
                    onChange={e => handleInputChange('registration_no', e.target.value)}
                    placeholder="Registration Number" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Pan / Vat No.</label>
                  <input type="text" value={form.pan_vat}
                    onChange={e => handleInputChange('pan_vat', e.target.value)}
                    placeholder="PAN/VAT" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Phone No.</label>
                  <input type="text" value={form.phone}
                    onChange={e => handleInputChange('phone', e.target.value)}
                    placeholder="Phone Number" />
                </div>
                <div className="form-group" style={{ flex: 1 }} />
              </div>

              {/* Row 4 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Fax No.</label>
                  <input type="text" value={form.faxNo}
                    onChange={e => handleInputChange('faxNo', e.target.value)}
                    placeholder="Fax Number" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Email Id</label>
                  <input type="email" value={form.email}
                    onChange={e => handleInputChange('email', e.target.value)}
                    placeholder="contact@company.com" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Website</label>
                  <input type="text" value={form.website}
                    onChange={e => handleInputChange('website', e.target.value)}
                    placeholder="www.website.com" />
                </div>
              </div>

              {/* Row 5 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 2 }}>
                  <label>API URL</label>
                  <input type="text" value={form.apiUrl}
                    onChange={e => handleInputChange('apiUrl', e.target.value)}
                    placeholder="https://api.example.com" />
                </div>
                 <div className="form-group" style={{ flex: 1 }}>
                   <label>Established</label>
                   <input
                     type="text"
                     value={form.established_date}
                     onChange={e => handleInputChange('established_date', e.target.value)}
                     placeholder="e.g. 2055 BS / 1999 AD"
                   />
                 </div>
              </div>

              {/* Row 6 */}
              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Affiliated To</label>
                  <input type="text" value={form.affiliatedTo}
                    onChange={e => handleInputChange('affiliatedTo', e.target.value)}
                    placeholder="Organization Body" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Slogan</label>
                  <input type="text" value={form.slogan}
                    onChange={e => handleInputChange('slogan', e.target.value)}
                    placeholder="Company Motto" />
                </div>
              </div>

              <SectionTitle>Branding Assets</SectionTitle>
              <div className="form-row" style={{ alignItems: 'flex-start', gap: '20px', marginBottom: '30px' }}>
                
                {/* Profile Logo Section */}
                <div className="form-group" style={{ flex: '1', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <UserCircle size={18} color="#0583ad" />
                    <div>
                      <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#1f2937', margin: 0, padding: 0 }}>Profile Logo</label>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
                    {schoolInfo?.logo ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', width: '100%' }}>
                        <div style={{ width: '120px', height: '120px', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <img src={resolveAssetUrl(schoolInfo.logo)} alt="Profile" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '5px' }}>
                          <label style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#374151', background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', transition: 'all 0.2s' }}>
                            Change
                            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'logo')} disabled={loading} />
                          </label>
                          <button type="button" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', transition: 'all 0.2s' }} onClick={() => handleImageRemove('logo')} disabled={loading}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ width: '100%', border: '2px dashed #cbd5e1', borderRadius: '8px', padding: '20px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#fff' }}>
                        <ImageIcon size={24} color="#9ca3af" style={{ marginBottom: '8px' }} />
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '10px' }}>Drop or browse</p>
                        <label className="btn btn-outline" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px' }}>
                          Choose
                          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'logo')} disabled={loading} />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                {/* Document Logo Section */}
                <div className="form-group" style={{ flex: '1', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <FileText size={18} color="#15803d" />
                    <div>
                      <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#1f2937', margin: 0, padding: 0 }}>Document Logo</label>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
                    {schoolInfo?.document_logo ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', width: '100%' }}>
                        <div style={{ width: '120px', height: '120px', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <img src={resolveAssetUrl(schoolInfo.document_logo)} alt="Document" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '5px' }}>
                          <label style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#374151', background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', transition: 'all 0.2s' }}>
                            Change
                            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'document_logo')} disabled={loading} />
                          </label>
                          <button type="button" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', transition: 'all 0.2s' }} onClick={() => handleImageRemove('document_logo')} disabled={loading}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ width: '100%', border: '2px dashed #cbd5e1', borderRadius: '8px', padding: '20px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#fff' }}>
                        <ImageIcon size={24} color="#9ca3af" style={{ marginBottom: '8px' }} />
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '10px' }}>Drop or browse</p>
                        <label className="btn btn-outline" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px' }}>
                          Choose
                          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'document_logo')} disabled={loading} />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                {/* Profile Background Section */}
                <div className="form-group" style={{ flex: '1', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <ImageIcon size={18} color="#8b5cf6" />
                    <div>
                      <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#1f2937', margin: 0, padding: 0 }}>Banner</label>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
                    {schoolInfo?.banner ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', width: '100%' }}>
                        <div style={{ width: '100%', height: '120px', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <img src={resolveAssetUrl(schoolInfo.banner)} alt="Banner" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'cover' }} />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '5px' }}>
                          <label style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#374151', background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', transition: 'all 0.2s' }}>
                            Change
                            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'banner')} disabled={loading} />
                          </label>
                          <button type="button" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px', fontWeight: '500', color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', transition: 'all 0.2s' }} onClick={() => handleImageRemove('banner')} disabled={loading}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ width: '100%', border: '2px dashed #cbd5e1', borderRadius: '8px', padding: '20px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#fff' }}>
                        <ImageIcon size={24} color="#9ca3af" style={{ marginBottom: '8px' }} />
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '10px' }}>Drop or browse</p>
                        <label className="btn btn-outline" style={{ cursor: 'pointer', margin: 0, padding: '4px 10px', fontSize: '12px' }}>
                          Choose
                          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload(e, 'banner')} disabled={loading} />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              <div className="form-btn-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm({ ...initialForm, ...schoolInfo })}
                >
                  Reset
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={loading}
                >
                  {loading ? 'Updating...' : 'Update'}
                </Button>
              </div>
            </>
          )}

          {/* ═══════════ GENERAL INFORMATION ═══════════ */}
          {isInfoView && (
            <div style={{ padding: '60px 40px', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
              <div style={{ marginBottom: '20px' }}>
                <RotateCcw size={48} color="var(--primary)" />
              </div>
              <h3 style={{ fontSize: '20px', fontWeight: '700', color: '#1e293b', marginBottom: '12px' }}>
                System Overview
              </h3>
              <p style={{ color: '#64748b', lineHeight: '1.7', fontSize: '14px' }}>
                Welcome to the <strong>Academic ERP System</strong>. All identity data and system settings are synchronized across all branches in real-time.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '30px' }}>
                {[
                  { label: 'Database Status', value: 'Connected', color: '#10b981' },
                  { label: 'API Health', value: 'Excellent', color: '#10b981' }
                ].map(item => (
                  <div key={item.label} style={{
                    background: '#f8fafc', border: '1px solid #e2e8f0',
                    borderRadius: '8px', padding: '16px', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center'
                  }}>
                    <span style={{ fontSize: '13px', color: '#475569', fontWeight: '500' }}>{item.label}</span>
                    <span className="status-badge active" style={{ background: item.color, color: '#fff', borderRadius: '20px', padding: '2px 12px', fontSize: '12px' }}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══════════ GENERAL CONFIGURATION ═══════════ */}
          {isConfigView && (
            <>
              <SectionTitle>General Configuration</SectionTitle>

              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Base Date Style</label>
                  <SearchableSelect
                    options={['B.S.', 'A.D.']}
                    value={form.base_date_style}
                    onChange={v => handleInputChange('base_date_style', v)}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Date Format</label>
                  <SearchableSelect
                    options={['DD-MM-YYYY', 'MM/DD/YYYY', 'YYYY.MM.DD']}
                    value={form.date_format}
                    onChange={v => handleInputChange('date_format', v)}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Date Separator</label>
                  <input type="text" value={form.date_separator}
                    onChange={e => handleInputChange('date_separator', e.target.value)}
                    maxLength={1} style={{ textAlign: 'center' }} />
                </div>
              </div>

              <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Reg. Prefix</label>
                  <input type="text" value={form.reg_prefix || ''}
                    onChange={e => handleInputChange('reg_prefix', e.target.value)}
                    placeholder="SPS-, STD, A, etc." />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Reg. Start</label>
                  <input type="number" min="1" value={form.reg_start ?? 1}
                    onChange={e => handleInputChange('reg_start', e.target.value === '' ? 1 : Number(e.target.value))}
                    placeholder="101" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Print Preview As</label>
                  <SearchableSelect
                    options={['Modal Dialog', 'New Window', 'Browser Print']}
                    value={form.print_preview_as}
                    onChange={v => handleInputChange('print_preview_as', v)}
                  />
                </div>
              </div>

              <div className="form-row" style={{ gap: '15px', marginBottom: '30px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Number of Copies</label>
                  <input type="number" value={form.no_of_copies}
                    onChange={e => handleInputChange('no_of_copies', e.target.value)} />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Cancel Voucher Within Days</label>
                  <input type="number" value={form.cancel_voucher_days}
                    onChange={e => handleInputChange('cancel_voucher_days', e.target.value)} />
                </div>
                <div className="form-group" style={{ flex: 1 }} />
              </div>

              {/* Radio Options Grid */}
              <div style={{
                background: '#f8fafc', border: '1px solid #e2e8f0',
                borderRadius: '8px', padding: '20px',
                display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '20px 30px', marginBottom: '30px'
              }}>
                <RadioGroup label="Hide Page Header"      name="hide_page_header"      value={form.hide_page_header}      onChange={handleInputChange} />
                <RadioGroup label="Hide Page Footer"      name="hide_page_footer"      value={form.hide_page_footer}      onChange={handleInputChange} />
                <RadioGroup label="Hide Company Name"     name="hide_company_name"     value={form.hide_company_name}     onChange={handleInputChange} />
                <RadioGroup label="Hide Company Address"  name="hide_company_address"  value={form.hide_company_address}  onChange={handleInputChange} />
                <RadioGroup label="Hide Report Name"      name="hide_report_name"      value={form.hide_report_name}      onChange={handleInputChange} />
                <RadioGroup label="Hide Print Date"       name="hide_print_date"       value={form.hide_print_date}       onChange={handleInputChange} />
                <RadioGroup label="Hide Page No"          name="hide_page_no"          value={form.hide_page_no}          onChange={handleInputChange} />
                <RadioGroup label="Store List State"      name="store_list_state"      value={form.store_list_state}      onChange={handleInputChange} />
                <RadioGroup label="Store Screen Capture"  name="store_screen_capture"  value={form.store_screen_capture}  onChange={handleInputChange} />
                <RadioGroup label="Print Date With Time"  name="print_date_with_time"  value={form.print_date_with_time}  onChange={handleInputChange} />
              </div>

              <div className="form-btn-row">
                <Button type="submit" variant="primary" disabled={loading}>
                  {loading ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Themed Alert Modal — same as ClassPage */}
      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal(p => ({ ...p, show: false }))}
      />
    </div>
  );
};

export default GeneralSetupPage;
