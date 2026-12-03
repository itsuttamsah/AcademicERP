import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Pencil } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';
import Button from '../../components/ui/Button';
import { confirmDialog } from '@/components/ConfirmDialog';

const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` });
const emptyRoute = { route_code: '', route_name: '', direction: 'Both', start_point: '', end_point: '', estimated_distance: '', estimated_duration: '', status: 'Active', remarks: '' };
const emptyStop = { stop_name: '', address: '', stop_order: '', pickup_time: '', dropoff_time: '', fare_amount: '', one_way_fare: '', status: 'Active' };

const RouteStopsClassStylePage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const [route, setRoute] = useState(emptyRoute);
  const [stops, setStops] = useState([]);
  const [stop, setStop] = useState(emptyStop);
  const [editingStop, setEditingStop] = useState(null);
  const [message, setMessage] = useState('');

  const loadStops = async () => {
    if (!id) return;
    const response = await fetch(`${API_URL}/api/transportation/routes/${id}/stops`, { headers: authHeaders() });
    if (response.ok) setStops(await response.json());
  };

  useEffect(() => {
    if (!editing) return;
    const loadRoute = async () => {
      const response = await fetch(`${API_URL}/api/transportation/routes`, { headers: authHeaders() });
      if (response.ok) {
        const routes = await response.json();
        const current = routes.find((item) => String(item.id) === String(id));
        if (current) setRoute({ ...emptyRoute, ...current });
      }
      loadStops();
    };
    loadRoute().catch(() => setMessage('Could not load route details.'));
  }, [editing, id]);

  const saveRoute = async (event) => {
    event.preventDefault();
    const response = await fetch(`${API_URL}/api/transportation/routes${editing ? `/${id}` : ''}`, {
      method: editing ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(route),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(result.error || 'Could not save route.'); return; }
    setMessage('Route saved successfully.');
    if (!editing) navigate(`/transportation/routes/${result.id}/edit`);
  };

  const saveStop = async (event) => {
    event.preventDefault();
    const endpoint = editingStop
      ? `${API_URL}/api/transportation/stops/${editingStop}`
      : `${API_URL}/api/transportation/routes/${id}/stops`;
    const response = await fetch(endpoint, {
      method: editingStop ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(stop),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(result.error || 'Could not save stop.'); return; }
    setMessage('Stop saved successfully.');
    setEditingStop(null);
    setStop({ ...emptyStop, stop_order: stops.length + 2 });
    loadStops();
  };

  const resetForm = () => {
    setRoute(editing ? route : emptyRoute);
    setStop({ ...emptyStop, stop_order: stops.length + 1 });
    setEditingStop(null);
    setMessage('');
  };

  const stopColumns = [
    { key: 'stop_order', label: 'ORDER', width: 70, align: 'center' },
    { key: 'stop_name', label: 'STOP NAME' },
    { key: 'address', label: 'ADDRESS' },
    { key: 'pickup_time', label: 'PICKUP', width: 90 },
    { key: 'dropoff_time', label: 'DROP-OFF', width: 90 },
    {
      key: 'fare_amount',
      label: 'FARE (TWO-WAY)',
      width: 140,
      align: 'right',
      render: (row) => Number(row.fare_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
    {
      key: 'one_way_fare',
      label: 'ONE-WAY FARE',
      width: 130,
      align: 'right',
      render: (row) => Number(row.one_way_fare || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
  ];

  return (
    <div className="module-container transportation-page">
      <div className="form-section transportation-form-page">
        <form onSubmit={saveRoute}>
          <div className="form-row">
            <div className="form-group">
              <label>Route Code<span className="req">*</span></label>
              <input required value={route.route_code} onChange={(event) => setRoute({ ...route, route_code: event.target.value })} />
            </div>
            <div className="form-group">
              <label>Route Name<span className="req">*</span></label>
              <input required value={route.route_name} onChange={(event) => setRoute({ ...route, route_name: event.target.value })} />
            </div>
            <div className="form-group">
              <label>Direction</label>
              <SearchableSelect
                options={['Both', 'Pickup', 'Drop-off'].map((value) => ({ value, label: value }))}
                value={route.direction}
                onChange={(value) => setRoute({ ...route, direction: value })}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Start Point</label>
              <input value={route.start_point} onChange={(event) => setRoute({ ...route, start_point: event.target.value })} />
            </div>
            <div className="form-group">
              <label>End Point</label>
              <input value={route.end_point} onChange={(event) => setRoute({ ...route, end_point: event.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Estimated Distance (km)</label>
              <input type="number" min="0" value={route.estimated_distance} onChange={(event) => setRoute({ ...route, estimated_distance: event.target.value })} />
            </div>
            <div className="form-group">
              <label>Estimated Duration (min)</label>
              <input type="number" min="0" value={route.estimated_duration} onChange={(event) => setRoute({ ...route, estimated_duration: event.target.value })} />
            </div>
            <div className="form-group">
              <label>Status</label>
              <SearchableSelect
                options={['Active', 'Inactive'].map((value) => ({ value, label: value }))}
                value={route.status}
                onChange={(value) => setRoute({ ...route, status: value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Remarks</label>
            <textarea rows="2" value={route.remarks} onChange={(event) => setRoute({ ...route, remarks: event.target.value })} />
          </div>
          <div className="form-btn-row">
            <button type="button" className="btn btn-success" onClick={() => navigate('/transportation/routes')}>
              Back To List
            </button>
            <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
            <Button type="submit" variant="primary"><Save size={14} /> Save Route</Button>
          </div>
        </form>

        {editing && (
          <div className="transportation-stops-section">
            <div className="transportation-section-title">
              <h3>Stops & Fares</h3>
              <span>{stops.length} stop{stops.length === 1 ? '' : 's'}</span>
            </div>
            <form onSubmit={saveStop}>
              <div className="form-row">
                <div className="form-group">
                  <label>Stop Name<span className="req">*</span></label>
                  <input required value={stop.stop_name} onChange={(event) => setStop({ ...stop, stop_name: event.target.value })} />
                </div>
                <div className="form-group">
                  <label>Address</label>
                  <input value={stop.address} onChange={(event) => setStop({ ...stop, address: event.target.value })} />
                </div>
                <div className="form-group">
                  <label>Order</label>
                  <input type="number" min="1" value={stop.stop_order} onChange={(event) => setStop({ ...stop, stop_order: event.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Pickup Time</label>
                  <input type="time" value={stop.pickup_time} onChange={(event) => setStop({ ...stop, pickup_time: event.target.value })} />
                </div>
                <div className="form-group">
                  <label>Drop-off Time</label>
                  <input type="time" value={stop.dropoff_time} onChange={(event) => setStop({ ...stop, dropoff_time: event.target.value })} />
                </div>
                <div className="form-group">
                  <label>Two-way Fare (Rs.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 1500"
                    value={stop.fare_amount ?? ''}
                    onChange={(event) => setStop({ ...stop, fare_amount: event.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>One-way Fare (Rs.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 900"
                    value={stop.one_way_fare ?? ''}
                    onChange={(event) => setStop({ ...stop, one_way_fare: event.target.value })}
                  />
                </div>
                <div className="form-group" style={{ alignSelf: 'flex-end', display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-success">
                    <Plus size={14} /> {editingStop ? 'Update Stop' : 'Add Stop'}
                  </button>
                  {editingStop && (
                    <Button type="button" variant="outline" onClick={() => { setEditingStop(null); setStop({ ...emptyStop, stop_order: stops.length + 1 }); }}>
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            </form>
            <DataTable
              columns={stopColumns}
              rows={stops}
              showActions
              onEdit={(row) => {
                setEditingStop(row.id);
                setStop({
                  ...emptyStop,
                  ...row,
                  fare_amount: row.fare_amount !== null && row.fare_amount !== undefined ? row.fare_amount : '',
                  one_way_fare: row.one_way_fare !== null && row.one_way_fare !== undefined ? row.one_way_fare : '',
                });
              }}
              onDelete={async (row) => {
                if (!await confirmDialog('Delete this stop?')) return;
                const response = await fetch(`${API_URL}/api/transportation/stops/${row.id}`, { method: 'DELETE', headers: authHeaders() });
                if (response.ok) loadStops();
              }}
            />
          </div>
        )}
        {message && <div className="transportation-message">{message}</div>}
      </div>
    </div>
  );
};

export default RouteStopsClassStylePage;
