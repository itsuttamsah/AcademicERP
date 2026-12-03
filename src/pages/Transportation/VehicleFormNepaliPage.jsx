import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import SearchableSelect from '../../components/SearchableSelect';
import NepaliDatePicker from '../../components/NepaliDatePicker';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';
import Button from '../../components/ui/Button';

const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` });
const empty = { vehicle_no: '', registration_no: '', vehicle_type: '', capacity: '', fuel_type: '', model: '', insurance_expiry: '', fitness_expiry: '', tax_expiry: '', status: 'Available', remarks: '' };
const expiryFields = [['insurance_expiry', 'Insurance Expiry'], ['fitness_expiry', 'Fitness Expiry'], ['tax_expiry', 'Tax Expiry']];

const VehicleFormNepaliPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  useEffect(() => {
    if (!editing) return;
    fetch(`${API_URL}/api/transportation/vehicles`, { headers: headers() })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => {
        const vehicle = data.find((item) => String(item.id) === String(id));
        if (vehicle) setForm({ ...empty, ...vehicle });
      })
      .catch(() => setMessage('Could not load vehicle details.'));
  }, [editing, id]);

  const save = async (event) => {
    event.preventDefault();
    const response = await fetch(`${API_URL}/api/transportation/vehicles${editing ? `/${id}` : ''}`, {
      method: editing ? 'PUT' : 'POST', headers: headers(), body: JSON.stringify(form),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(result.error || 'Could not save vehicle.'); return; }
    navigate('/transportation/vehicles');
  };

  return (
    <div className="module-container transportation-page">
      <div className="form-section transportation-form-page">
        <form onSubmit={save}>
          <div className="form-row">
            <div className="form-group"><label>Vehicle No.<span className="req">*</span></label><input required value={form.vehicle_no} onChange={(event) => setField('vehicle_no', event.target.value)} /></div>
            <div className="form-group"><label>Registration No.</label><input value={form.registration_no} onChange={(event) => setField('registration_no', event.target.value)} /></div>
            <div className="form-group"><label>Vehicle Type</label><input value={form.vehicle_type} onChange={(event) => setField('vehicle_type', event.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Capacity</label><input type="number" min="0" value={form.capacity} onChange={(event) => setField('capacity', event.target.value)} /></div>
            <div className="form-group"><label>Fuel Type</label><input value={form.fuel_type} onChange={(event) => setField('fuel_type', event.target.value)} /></div>
            <div className="form-group"><label>Make / Model</label><input value={form.model} onChange={(event) => setField('model', event.target.value)} /></div>
          </div>
          <div className="form-row">
            {expiryFields.map(([key, label]) => <div className="form-group" key={key}><label>{label}</label><NepaliDatePicker value={form[key]} onChange={(value) => setField(key, value)} /></div>)}
            <div className="form-group"><label>Status</label><SearchableSelect options={['Available', 'Assigned', 'Under Maintenance', 'Retired'].map((value) => ({ value, label: value }))} value={form.status} onChange={(value) => setField('status', value)} /></div>
          </div>
          <div className="form-group"><label>Remarks</label><textarea rows="2" value={form.remarks} onChange={(event) => setField('remarks', event.target.value)} /></div>
          {message && <div className="transportation-message">{message}</div>}
          <div className="form-btn-row"><button type="button" className="btn btn-success" onClick={() => navigate('/transportation/vehicles')}>Back To List</button><Button type="button" variant="outline" onClick={() => setForm(editing ? form : empty)}><X size={14} /> Reset</Button><Button type="submit" variant="primary"><Save size={14} /> Save</Button></div>
        </form>
      </div>
    </div>
  );
};

export default VehicleFormNepaliPage;
