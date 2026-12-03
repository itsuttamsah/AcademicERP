import React, { useState, useEffect } from 'react';
import { 
  User, Briefcase, Calendar, Phone, Mail, MapPin, 
  TrendingUp, CreditCard, Clock, Award, Printer, Edit2, 
  History, FileText, Camera, ChevronRight, Download, Filter, Search, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SearchableSelect from '@/components/SearchableSelect';
import API_URL from '@/config/api';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

const EmployeeProfilePage = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const fileInputRef = React.useRef(null);

  // Fetch all employees for the dropdown
  useEffect(() => {
    const fetchList = async () => {
      try {
        const data = await apiClient.get('/api/teachers?include_left=1');
        setEmployees(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to fetch employee list:', err);
      }
    };
    fetchList();
  }, []);

  // Fetch specific employee details
  useEffect(() => {
    if (!selectedId) {
      setEmployee(null);
      return;
    }

    const fetchDetails = async () => {
      setLoading(true);
      try {
        const data = await apiClient.get(`/api/teachers/${selectedId}`);
        setEmployee(data);
      } catch (err) {
        console.error('Failed to fetch details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [selectedId]);

  const employeeOptions = employees.map(e => {
    const fullName = `${e.first_name || ''} ${e.middle_name ? e.middle_name + ' ' : ''}${e.last_name || ''}`.trim();
    const id = e.employee_code || e.employee_id || e.id;
    const parts = [fullName, id];
    if (e.designation) parts.push(e.designation);
    if (e.department) parts.push(e.department);
    return {
      value: e.id.toString(),
      label: parts.join(' - ')
    };
  });

  const StatCard = ({ icon: Icon, label, value, color, trend }) => (
    <div className="stat-card" style={{
      background: '#fff',
      padding: '20px',
      borderRadius: '12px',
      border: '1px solid #e2e8f0',
      display: 'flex',
      alignItems: 'center',
      gap: '15px',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
    }}>
      <div style={{
        width: '48px',
        height: '48px',
        borderRadius: '10px',
        background: `${color}15`,
        color: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Icon size={24} />
      </div>
      <div>
        <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>{label}</div>
        <div style={{ fontSize: '20px', fontWeight: '700', color: '#1e293b' }}>{value}</div>
        {trend && <div style={{ fontSize: '11px', color: trend.includes('-') ? '#ef4444' : '#10b981', marginTop: '2px' }}>{trend}</div>}
      </div>
    </div>
  );

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedId) return;

    const formData = new FormData();
    formData.append('photo', file);

    setUploading(true);
    try {
      const data = await apiClient.post(`/api/teachers/${selectedId}/upload-photo`, formData);
      if (data.success) {
        setEmployee({ ...employee, photo: data.photo });
      } else {
        alert(data.error || 'Failed to upload photo');
      }
    } catch (err) {
      console.error('Photo upload error:', err);
      alert(err.message || 'An error occurred while uploading the photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="module-container" style={{ background: '#f8fafc', minHeight: '100vh', fontFamily: '"IBM Plex Sans", sans-serif' }}>
      {/* SEARCH HEADER */}
      <div style={{ 
        padding: '20px 24px', 
        background: '#fff', 
        borderBottom: '1px solid #e2e8f0',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ width: '400px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
            Select Employee Profile
          </label>
          <SearchableSelect 
            options={employeeOptions} 
            value={selectedId} 
            onChange={setSelectedId}
            placeholder="Search by name, code or designation..."
          />
        </div>
        {employee && (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              className="btn-secondary" 
              onClick={() => window.print()}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
            >
              <Printer size={16} /> Print Profile
            </button>
            <Button 
              variant="primary" 
              onClick={() => navigate('/teacher/update', { state: { editStaffId: employee.id } })}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '6px', background: 'var(--primary)', color: '#fff', border: 'none', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
            >
              <Edit2 size={16} /> Edit Profile
            </Button>
          </div>
        )}

        <style>{`
          .print-only-container { display: none !important; }
          @media print {
            .navbar, .sidebar, .page-lister, .btn-primary, .btn-secondary, .module-container > div:first-child, .tabs-header, .stat-grid { display: none !important; }
            .print-only-container { display: block !important; padding: 20px; color: #000; background: #fff; width: 100%; position: absolute; top: 0; left: 0; z-index: 9999; }
            .print-section { margin-bottom: 30px; break-inside: avoid; }
            .print-title { font-size: 18px; font-weight: 700; border-bottom: 2px solid #0583ad; padding-bottom: 8px; margin-bottom: 15px; color: #0583ad; text-transform: uppercase; }
            .print-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .print-label { font-weight: 600; color: #4b5563; width: 160px; display: inline-block; font-size: 13px; }
            .print-value { color: #111; font-size: 13px; }
          }
        `}</style>
      </div>

      {/* ═══════════════ PRINT ONLY VIEW ═══════════════ */}
      {employee && (
        <div className="print-only-container">
          <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '3px solid #0583ad', paddingBottom: '20px' }}>
            <h1 style={{ margin: 0, fontSize: '26px', color: '#0583ad' }}>EMPLOYEE PROFILE RECORD</h1>
            <p style={{ margin: '5px 0', fontSize: '13px', color: '#666' }}>Official Institutional Documentation</p>
          </div>

          <div className="print-section">
            <div className="print-grid">
              <div style={{ display: 'flex', gap: '20px' }}>
                <div style={{ width: '120px', height: '120px', borderRadius: '8px', border: '1px solid #ddd', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {employee.photo ? (
                    <img src={employee.photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Staff" />
                  ) : (
                    <img src={(employee.gender || '').toLowerCase() === 'female' ? '/assets/Employee-Female-Icon.png' : '/assets/Employee-Male-Icon.png'} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} alt="Staff Placeholder" />
                  )}
                </div>
                <div>
                  <h2 style={{ margin: '0 0 10px 0', fontSize: '22px', color: '#1e293b' }}>{`${employee.first_name || ''} ${employee.middle_name ? employee.middle_name + ' ' : ''}${employee.last_name || ''}`.trim()}</h2>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Employee Code:</span> <span className="print-value">{employee.employee_code || employee.employee_id || '—'}</span></p>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Designation:</span> <span className="print-value">{employee.designation || '—'}</span></p>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Department:</span> <span className="print-value">{employee.department || '—'}</span></p>
                </div>
              </div>
              <div style={{ padding: '15px', background: '#f8fafc', borderRadius: '8px' }}>
                <p><span className="print-label">Status:</span> <span className="print-value" style={{ fontWeight: 700, color: '#10b981' }}>{employee.status?.toUpperCase() || 'ACTIVE'}</span></p>
                <p><span className="print-label">Joining Date:</span> <span className="print-value">{employee.join_date || '—'}</span></p>
                <p><span className="print-label">Blood Group:</span> <span className="print-value">{employee.blood_group || '—'}</span></p>
                <p><span className="print-label">Category:</span> <span className="print-value">{employee.category || '—'}</span></p>
              </div>
            </div>
          </div>

          <div className="print-section">
            <div className="print-title">Personal & Contact Details</div>
            <div className="print-grid">
              <div>
                <p><span className="print-label">Father's Name:</span> <span className="print-value">{employee.father_name || '—'}</span></p>
                <p><span className="print-label">Mobile No:</span> <span className="print-value">{employee.contact_no || '—'}</span></p>
                <p><span className="print-label">Email:</span> <span className="print-value">{employee.email || '—'}</span></p>
              </div>
              <div>
                <p><span className="print-label">Gender:</span> <span className="print-value">{employee.gender || '—'}</span></p>
                <p><span className="print-label">Marital Status:</span> <span className="print-value">{employee.marital_status || '—'}</span></p>
                <p><span className="print-label">Address:</span> <span className="print-value">{employee.perm_address || '—'}</span></p>
              </div>
            </div>
          </div>

          <div className="print-section">
            <div className="print-title">Professional & Bank Information</div>
            <div className="print-grid">
              <div>
                <p><span className="print-label">Qualification:</span> <span className="print-value">{employee.qualification || '—'}</span></p>
                <p><span className="print-label">PAN Number:</span> <span className="print-value">{employee.pan_id || '—'}</span></p>
                <p><span className="print-label">Citizenship No:</span> <span className="print-value">{employee.citizenship_no || '—'}</span></p>
              </div>
              <div>
                <p><span className="print-label">Bank Name:</span> <span className="print-value">{employee.bank_name || '—'}</span></p>
                <p><span className="print-label">Account Name:</span> <span className="print-value">{employee.bank_acc_name || '—'}</span></p>
                <p><span className="print-label">Account No:</span> <span className="print-value">{employee.bank_acc_no || '—'}</span></p>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '60px', display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: '150px', borderBottom: '1px solid #000', marginBottom: '5px' }}></div>
              <p style={{ fontSize: '11px' }}>Employee's Signature</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: '150px', borderBottom: '1px solid #000', marginBottom: '5px' }}></div>
              <p style={{ fontSize: '11px' }}>Authorized Authority</p>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ MAIN UI ═══════════════ */}
      <div className="portfolio-content" style={{ padding: '24px' }}>
        {!selectedId ? (
          <div style={{ textAlign: 'center', padding: '100px 0' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <User size={40} color="var(--primary)" />
            </div>
            <h3 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '8px' }}>No Employee Selected</h3>
            <p style={{ color: '#64748b' }}>Please select a staff member from the dropdown above to view their professional profile.</p>
          </div>
        ) : loading ? (
          <Spinner container text="Loading employee profile..." />
        ) : employee && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', marginBottom: '24px' }}>
              {/* LEFT: PROFILE HERO */}
              <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                <div style={{ height: '100px', background: 'linear-gradient(135deg, var(--primary) 0%, #007f98 100%)' }} />
                <div style={{ padding: '0 20px 24px', marginTop: '-50px', textAlign: 'center' }}>
                  <div 
                    className="photo-overlay-container"
                    style={{ width: '100px', height: '100px', borderRadius: '50%', border: '4px solid #fff', boxShadow: '0 4px 10px rgba(0,0,0,0.1)', margin: '0 auto', background: '#f1f5f9', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', cursor: 'pointer' }}
                    onClick={() => fileInputRef.current?.click()}
                    title="Click to change photo"
                  >
                    {uploading ? (
                      <div className="spin-anim"><TrendingUp size={24} color="var(--primary)" /></div>
                    ) : employee.photo && !employee.photo.includes('undefined') && !employee.photo.includes('null') ? (
                      <>
                        <img src={employee.photo.startsWith('http') ? employee.photo : `${API_URL}${employee.photo}`} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <div className="photo-overlay" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: '0.2s' }}>
                          <Camera size={24} color="#fff" />
                        </div>
                      </>
                    ) : (
                      <>
                        <img src={(employee.gender || '').toLowerCase() === 'female' ? '/assets/Employee-Female-Icon.png' : '/assets/Employee-Male-Icon.png'} alt="Placeholder" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} />
                        <div className="photo-overlay" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: '0.2s' }}>
                          <Camera size={20} color="#fff" />
                          <span style={{ fontSize: '10px', color: '#fff', marginTop: '4px' }}>Add Photo</span>
                        </div>
                      </>
                    )}
                  </div>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    accept="image/*" 
                    onChange={handlePhotoUpload} 
                  />
                  <h2 style={{ marginTop: '16px', fontSize: '20px', fontWeight: '700', color: '#1e293b' }}>
                    {`${employee.first_name || ''} ${employee.middle_name ? employee.middle_name + ' ' : ''}${employee.last_name || ''}`.trim()}
                  </h2>
                  <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>Code: {employee.employee_code || employee.employee_id || employee.id}</div>
                  <div style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '20px', background: '#ecfdf5', color: '#059669', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase' }}>
                    {employee.status || 'Active'}
                  </div>
                  
                  <div style={{ borderTop: '1px solid #f1f5f9', marginTop: '20px', paddingTop: '20px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', color: '#475569' }}>
                      <Briefcase size={16} /> <span><strong>{employee.designation || 'Not Set'}</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', color: '#475569' }}>
                      <Award size={16} /> <span>Dept: <strong>{employee.department || 'General'}</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', color: '#475569' }}>
                      <Calendar size={16} /> <span>Joined: <strong>{employee.join_date || 'N/A'}</strong></span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: STATS & TABS */}
              <div>
                <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '24px' }}>
                  <StatCard icon={Clock} label="Leave Balance" value="N/A" color="#3b82f6" trend="Module Setup Pending" />
                  <StatCard icon={TrendingUp} label="Service Status" value={employee.status ? employee.status.charAt(0).toUpperCase() + employee.status.slice(1) : 'Active'} color="#8b5cf6" trend={employee.join_date ? `Joined: ${employee.join_date}` : 'Join date not set'} />
                  <StatCard icon={CreditCard} label="Payroll Status" value={employee.bank_acc_no ? 'Verified' : 'Pending Info'} color="#f59e0b" trend={employee.bank_name || 'No bank assigned'} />
                </div>

                <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', height: 'calc(100% - 110px)' }}>
                  <div className="tabs-header" style={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
                    {['profile', 'professional', 'payroll', 'documents'].map(tab => (
                      <button 
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        style={{ 
                          padding: '16px 24px', fontSize: '13px', fontWeight: '600', 
                          color: activeTab === tab ? 'var(--primary)' : '#64748b',
                          background: 'none', border: 'none',
                          borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent',
                          textTransform: 'capitalize', cursor: 'pointer'
                        }}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  
                  <div style={{ padding: '24px', maxHeight: '420px', overflowY: 'auto' }}>
                    {activeTab === 'profile' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <User size={16} /> Personal Details
                          </h4>
                          {[
                            ['Gender', employee.gender],
                            ['Date of Birth (AD)', employee.dob_ad],
                            ['Date of Birth (BS)', employee.dob_bs],
                            ['Marital Status', employee.marital_status],
                            ['Blood Group', employee.blood_group],
                            ['Nationality', employee.nationality]
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Phone size={16} /> Contact Information
                          </h4>
                          {[
                            ['Mobile No', employee.contact_no],
                            ['Personal Email', employee.personal_email || employee.email],
                            ['Office Email', employee.office_email],
                            ['Permanent Address', employee.perm_address],
                            ['Temporary Address', employee.temp_address],
                            ['Emergency Contact', employee.emerg_name ? `${employee.emerg_name} (${employee.emerg_phone || 'No phone'})` : '']
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b', textAlign: 'right', maxWidth: '220px' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTab === 'professional' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px' }}>Education & Qualifications</h4>
                          {[
                            ['Highest Qualification', employee.qualification],
                            ['Level', employee.level],
                            ['Category', employee.category],
                            ['Teaching Staff', employee.is_teaching ? 'Yes' : 'No']
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px' }}>Service Details</h4>
                          {[
                            ['Date of Joining', employee.join_date],
                            ['Staff Code', employee.employee_code],
                            ['Status', employee.status]
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTab === 'payroll' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px' }}>Identification Numbers</h4>
                          {[
                            ['PAN Number', employee.pan_id],
                            ['Citizenship No', employee.citizenship_no]
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '700', color: 'var(--primary)' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                        <div>
                          <h4 style={{ fontSize: '14.5px', fontWeight: '700', color: '#1e293b', marginBottom: '16px' }}>Banking Information</h4>
                          {[
                            ['Bank Name', employee.bank_name],
                            ['Bank Branch', employee.bank_branch],
                            ['Account Name', employee.bank_acc_name],
                            ['Account Number', employee.bank_acc_no]
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '600', color: '#1e293b' }}>{val || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTab === 'documents' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '20px' }}>
                        {employee.photo && !employee.photo.includes('undefined') && !employee.photo.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <User size={32} color="var(--primary)" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Profile Photo</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.photo.startsWith('http') ? employee.photo : `${API_URL}${employee.photo}`;
                                setPreviewDoc({ url, label: 'Profile Photo' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {employee.signature && !employee.signature.includes('undefined') && !employee.signature.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#059669" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Signature</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.signature.startsWith('http') ? employee.signature : `${API_URL}${employee.signature}`;
                                setPreviewDoc({ url, label: 'Signature' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {employee.citizenshipPhoto && !employee.citizenshipPhoto.includes('undefined') && !employee.citizenshipPhoto.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#8b5cf6" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Citizenship</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.citizenshipPhoto.startsWith('http') ? employee.citizenshipPhoto : `${API_URL}${employee.citizenshipPhoto}`;
                                setPreviewDoc({ url, label: 'Citizenship' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {employee.panPhoto && !employee.panPhoto.includes('undefined') && !employee.panPhoto.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#f59e0b" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>PAN</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.panPhoto.startsWith('http') ? employee.panPhoto : `${API_URL}${employee.panPhoto}`;
                                setPreviewDoc({ url, label: 'PAN Photo' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {employee.licensePhoto && !employee.licensePhoto.includes('undefined') && !employee.licensePhoto.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#ec4899" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>License</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.licensePhoto.startsWith('http') ? employee.licensePhoto : `${API_URL}${employee.licensePhoto}`;
                                setPreviewDoc({ url, label: 'License' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {employee.nationalIdPhoto && !employee.nationalIdPhoto.includes('undefined') && !employee.nationalIdPhoto.includes('null') && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#ef4444" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>National ID</div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = employee.nationalIdPhoto.startsWith('http') ? employee.nationalIdPhoto : `${API_URL}${employee.nationalIdPhoto}`;
                                setPreviewDoc({ url, label: 'National ID' });
                              }}
                              style={{ marginTop: '10px', display: 'block', width: '100%', background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer', textAlign: 'center' }}
                            >
                              Preview
                            </button>
                          </div>
                        )}
                        {!employee.photo && !employee.signature && !employee.citizenshipPhoto && !employee.panPhoto && !employee.licensePhoto && !employee.nationalIdPhoto && (
                          <div style={{ padding: '40px', gridColumn: '1/-1', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                            No documents uploaded for this employee.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {previewDoc && (
        <div className="photo-modal-overlay" style={{ zIndex: 1100 }} onClick={() => setPreviewDoc(null)}>
          <div className="photo-modal" onClick={e => e.stopPropagation()} style={{ width: '800px', maxWidth: '95vw', height: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div className="photo-modal-header">
              <h3 style={{ margin: 0, color: '#1e293b' }}>{previewDoc.label}</h3>
              <button className="photo-modal-close" onClick={() => setPreviewDoc(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ flex: 1, padding: '16px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(previewDoc.url) ? (
                <img src={previewDoc.url} alt={previewDoc.label} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
              ) : (
                <iframe src={previewDoc.url} title={previewDoc.label} style={{ width: '100%', height: '100%', border: 'none', borderRadius: '4px' }} />
              )}
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .stat-card { transition: transform 0.2s, box-shadow 0.2s; cursor: default; }
        .stat-card:hover { transform: translateY(-3px); box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); }
        .spin-anim { animation: spin 2s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .photo-overlay-container:hover .photo-overlay { opacity: 1 !important; }
        .photo-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(2px);
        }
        .photo-modal {
          background: #fff;
          border-radius: 12px;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
          overflow: hidden;
          animation: modalSlideUp 0.3s ease-out;
        }
        @keyframes modalSlideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .photo-modal-header {
          padding: 16px 20px;
          border-bottom: 1px solid #f1f5f9;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .photo-modal-header h3 { font-size: 16px; font-weight: 700; color: #1e293b; margin: 0; }
        .photo-modal-close { background: none; border: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 4px; transition: all 0.2s; }
        .photo-modal-close:hover { background: #f1f5f9; color: #475569; }
      `}} />
    </div>
  );
};

export default EmployeeProfilePage;
