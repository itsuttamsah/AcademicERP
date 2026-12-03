import React, { useEffect, useState } from 'react';
import { BusFront, MapPin, Plus, Trash2, Pencil, Save, X } from 'lucide-react';
import API_URL from '../../config/api';
import SearchableSelect from '../../components/SearchableSelect';
import { getAuthToken } from '../../utils/authUtils';
import Button from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

const authHeaders = () => {
  const token = getAuthToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const blankRoute = { route_code: '', route_name: '', direction: 'Both', start_point: '', end_point: '', estimated_distance: '', estimated_duration: '', remarks: '' };
const blankStop = { stop_name: '', address: '', stop_order: '', pickup_time: '', dropoff_time: '', fare_amount: '', one_way_fare: '' };

const TransportationPage = () => {
  const [routes, setRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [stops, setStops] = useState([]);
  const [routeForm, setRouteForm] = useState(blankRoute);
  const [stopForm, setStopForm] = useState(blankStop);
  const [editingRoute, setEditingRoute] = useState(null);
  const [editingStop, setEditingStop] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const loadRoutes = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/transportation/routes`, { headers: authHeaders() });
      if (!response.ok) throw new Error('Failed to load routes');
      const data = await response.json();
      setRoutes(Array.isArray(data) ? data : []);
    } catch (error) { setNotice(error.message); } finally { setLoading(false); }
  };

  const loadStops = async (route) => {
    setSelectedRoute(route);
    setEditingStop(null);
    setStopForm({ ...blankStop, stop_order: Number(route.stop_count || 0) + 1 });
    const response = await fetch(`${API_URL}/api/transportation/routes/${route.id}/stops`, { headers: authHeaders() });
    if (response.ok) setStops(await response.json());
  };

  useEffect(() => { loadRoutes(); }, []);

  const saveRoute = async (event) => {
    event.preventDefault();
    setNotice('');
    const response = await fetch(`${API_URL}/api/transportation/routes${editingRoute ? `/${editingRoute}` : ''}`, {
      method: editingRoute ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(routeForm)
    });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setNotice(result.error || 'Could not save route'); return; }
    const saved = await response.json();
    setRouteForm(blankRoute); setEditingRoute(null); setNotice('Route saved successfully.'); await loadRoutes();
    if (selectedRoute?.id === saved.id) loadStops(saved);
  };

  const saveStop = async (event) => {
    event.preventDefault();
    if (!selectedRoute) return;
    const endpoint = editingStop ? `${API_URL}/api/transportation/stops/${editingStop}` : `${API_URL}/api/transportation/routes/${selectedRoute.id}/stops`;
    const response = await fetch(endpoint, { method: editingStop ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(stopForm) });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setNotice(result.error || 'Could not save stop'); return; }
    setStopForm({ ...blankStop, stop_order: stops.length + 2 }); setEditingStop(null); setNotice('Stop saved successfully.'); loadStops(selectedRoute); loadRoutes();
  };

  const remove = async (type, id) => {
    if (!await confirmDialog(`Delete this ${type}?`)) return;
    const endpoint = type === 'route' ? `${API_URL}/api/transportation/routes/${id}` : `${API_URL}/api/transportation/stops/${id}`;
    const response = await fetch(endpoint, { method: 'DELETE', headers: authHeaders() });
    if (response.ok) { setNotice(`${type[0].toUpperCase()}${type.slice(1)} deleted.`); if (type === 'route') { setSelectedRoute(null); setStops([]); loadRoutes(); } else { loadStops(selectedRoute); loadRoutes(); } }
  };

  return <div className="module-container" style={{ height: '100%', overflow: 'auto', padding: '20px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}><BusFront size={25} color="#0f766e" /><div><h1 style={{ margin: 0, fontSize: 22, color: '#0f172a' }}>Transportation</h1><p style={{ margin: '3px 0 0', color: '#64748b', fontSize: 13 }}>Routes and stops setup</p></div></div>
    {notice && <div style={{ padding: '10px 12px', marginBottom: 14, background: '#f0fdfa', color: '#115e59', border: '1px solid #99f6e4', borderRadius: 4 }}>{notice}</div>}
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(380px, 1fr) minmax(380px, 1.3fr)', gap: 18, alignItems: 'start' }}>
      <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 6, padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><h2 style={{ margin: 0, fontSize: 16 }}>Routes</h2><button className="btn btn-success" type="button" onClick={() => { setEditingRoute(null); setRouteForm(blankRoute); }}><Plus size={14} /> New Route</button></div>
        <form onSubmit={saveRoute} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
          {[["route_code", 'Route Code'], ["route_name", 'Route Name'], ["start_point", 'Start Point'], ["end_point", 'End Point'], ["estimated_distance", 'Distance (km)'], ["estimated_duration", 'Duration (min)']].map(([key, label]) => <label key={key} style={{ fontSize: 12, color: '#475569' }}>{label}<input required={key === 'route_code' || key === 'route_name'} type={key.includes('distance') || key.includes('duration') ? 'number' : 'text'} value={routeForm[key]} onChange={(event) => setRouteForm({ ...routeForm, [key]: event.target.value })} /></label>)}
          <label style={{ fontSize: 12, color: '#475569' }}>Direction<SearchableSelect options={['Both', 'Pickup', 'Drop-off'].map((value) => ({ value, label: value }))} value={routeForm.direction} onChange={(value) => setRouteForm({ ...routeForm, direction: value })} /></label>
          <label style={{ fontSize: 12, color: '#475569', gridColumn: '1 / -1' }}>Remarks<textarea rows="2" value={routeForm.remarks} onChange={(event) => setRouteForm({ ...routeForm, remarks: event.target.value })} /></label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}><button className="btn btn-success" type="submit"><Save size={14} /> {editingRoute ? 'Update Route' : 'Save Route'}</button>{editingRoute && <Button variant="outline" type="button" onClick={() => { setEditingRoute(null); setRouteForm(blankRoute); }}><X size={14} /> Cancel</Button>}</div>
        </form>
        {loading ? <Spinner container text="Loading routes..." /> : <div style={{ display: 'grid', gap: 8 }}>{routes.map((route) => <div key={route.id} onClick={() => loadStops(route)} style={{ border: `1px solid ${selectedRoute?.id === route.id ? '#0f766e' : '#e2e8f0'}`, borderRadius: 4, padding: 10, cursor: 'pointer', background: selectedRoute?.id === route.id ? '#f0fdfa' : '#fff' }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{route.route_name}</strong><span style={{ fontSize: 11, color: '#64748b' }}>{route.route_code}</span></div><div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{route.start_point || '-'} to {route.end_point || '-'} | {route.stop_count || 0} stops</div><div style={{ display: 'flex', gap: 6, marginTop: 8 }}><Button variant="outline" type="button" onClick={(event) => { event.stopPropagation(); setEditingRoute(route.id); setRouteForm({ ...blankRoute, ...route }); }}><Pencil size={13} /> Edit</Button><Button variant="outline" type="button" onClick={(event) => { event.stopPropagation(); remove('route', route.id); }}><Trash2 size={13} /></Button></div></div>)}</div>}
      </section>
      <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 6, padding: 16, minHeight: 300 }}>
        {!selectedRoute ? (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: 55 }}>
            <MapPin size={30} /><p>Select a route to manage its stops.</p>
          </div>
        ) : (
          <>
            <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>
              {selectedRoute.route_name} <span style={{ color: '#64748b', fontWeight: 400 }}>Stops</span>
            </h2>
            <form onSubmit={saveStop} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 18 }}>
              <label style={{ fontSize: 12, color: '#475569' }}>Stop Name *<input required style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.stop_name} onChange={(e) => setStopForm({ ...stopForm, stop_name: e.target.value })} /></label>
              <label style={{ fontSize: 12, color: '#475569' }}>Address<input style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.address} onChange={(e) => setStopForm({ ...stopForm, address: e.target.value })} /></label>
              <label style={{ fontSize: 12, color: '#475569' }}>Order<input type="number" min="1" style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.stop_order} onChange={(e) => setStopForm({ ...stopForm, stop_order: e.target.value })} /></label>
              <label style={{ fontSize: 12, color: '#475569' }}>Pickup Time<input type="time" style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.pickup_time} onChange={(e) => setStopForm({ ...stopForm, pickup_time: e.target.value })} /></label>
              <label style={{ fontSize: 12, color: '#475569' }}>Drop-off Time<input type="time" style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.dropoff_time} onChange={(e) => setStopForm({ ...stopForm, dropoff_time: e.target.value })} /></label>
              <div />
              <label style={{ fontSize: 12, color: '#475569' }}>Two-way Fare (Rs)<input type="number" min="0" step="0.01" style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.fare_amount} onChange={(e) => setStopForm({ ...stopForm, fare_amount: e.target.value })} /></label>
              <label style={{ fontSize: 12, color: '#475569' }}>One-way Fare (Rs)<input type="number" min="0" step="0.01" style={{ width: '100%', padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }} value={stopForm.one_way_fare} onChange={(e) => setStopForm({ ...stopForm, one_way_fare: e.target.value })} /></label>
              <div />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
                <button className="btn btn-success" type="submit"><Save size={14} /> {editingStop ? 'Update Stop' : 'Add Stop'}</button>
                {editingStop && <Button variant="outline" type="button" onClick={() => { setEditingStop(null); setStopForm(blankStop); }}><X size={14} /> Cancel</Button>}
              </div>
            </form>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ minWidth: 680 }}>
                <thead>
                  <tr>
                    <th>Order</th><th>Stop Name</th><th>Address</th><th>Pickup</th><th>Drop-off</th>
                    <th style={{ textAlign: 'right' }}>2-Way (Rs)</th>
                    <th style={{ textAlign: 'right' }}>1-Way (Rs)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {stops.map((stop) => (
                    <tr key={stop.id}>
                      <td>{stop.stop_order}</td>
                      <td>{stop.stop_name}</td>
                      <td>{stop.address || '-'}</td>
                      <td>{stop.pickup_time || '-'}</td>
                      <td>{stop.dropoff_time || '-'}</td>
                      <td style={{ textAlign: 'right' }}>{Number(stop.fare_amount || 0).toLocaleString()}</td>
                      <td style={{ textAlign: 'right' }}>{Number(stop.one_way_fare || 0).toLocaleString()}</td>
                      <td>
                        <Button variant="outline" type="button" onClick={() => { setEditingStop(stop.id); setStopForm({ ...blankStop, ...stop, fare_amount: stop.fare_amount ?? '', one_way_fare: stop.one_way_fare ?? '' }); }}><Pencil size={13} /></Button>{' '}
                        <Button variant="outline" type="button" onClick={() => remove('stop', stop.id)}><Trash2 size={13} /></Button>
                      </td>
                    </tr>
                  ))}
                  {stops.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#94a3b8', padding: 16 }}>No stops yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  </div>;
};

export default TransportationPage;
