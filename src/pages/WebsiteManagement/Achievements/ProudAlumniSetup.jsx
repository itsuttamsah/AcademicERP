import React, { useState, useEffect } from 'react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Star, Trophy, Users } from 'lucide-react';

const ProudAlumniSetup = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/alumni?proud=true`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchItems(); }, []);

  const toggleProud = async (item) => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/alumni/${item.id}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_proud: false })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Removed', message: 'Alumni removed from Proud Gallery.' });
        fetchItems();
      }
    } catch (err) {}
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { 
      key: 'photo_url', 
      label: 'PHOTO', 
      width: 80, 
      align: 'center',
      render: row => (
        <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', margin: '0 auto', background: '#f1f5f9' }}>
          {row.photo_url ? <img src={`${API_URL}${row.photo_url}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Users size={20} color="#cbd5e1" />}
        </div>
      )
    },
    { key: 'name', label: 'NAME', align: 'left' },
    { key: 'batch', label: 'BATCH', width: 120 },
    { key: 'profession', label: 'PROFESSION', align: 'left' },
    { 
      key: 'achievement', 
      label: 'KEY ACHIEVEMENT', 
      align: 'left',
      render: row => <span style={{ fontStyle: 'italic', color: '#64748b' }}>{row.achievement || '-'}</span>
    }
  ];

  const filtered = items.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '15px', marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div style={{ background: '#fff', padding: '10px', borderRadius: '50%', color: '#10b981' }}>
            <Trophy size={24} />
          </div>
          <div>
            <h4 style={{ margin: '0 0 4px', color: '#166534', fontWeight: '800' }}>Proud Alumni Showcase</h4>
            <p style={{ margin: 0, color: '#15803d', fontSize: '13px' }}>The records below are currently featured in the website's Achievement Gallery.</p>
          </div>
        </div>

        <TableControls
          searchValue={search}
          onSearchChange={setSearch}
          title="Featured_Alumni"
        />
        <DataTable 
          columns={columns} 
          rows={filtered} 
          onDelete={toggleProud} 
          deleteIcon={Star}
          deleteLabel="Unmark"
          totalCount={filtered.length} 
        />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default ProudAlumniSetup;
