import React, { useState, useMemo, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
const CommentSetupPage = () => {
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [alertMsg, setAlertMsg] = useState({ show: false, type: 'success', message: '' });
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/exam-comments');
      setComments(data || []);
    } catch (err) {
      console.error("Failed to fetch comments", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, []);

  const emptyForm = {
    title: '',
    comment_text: '',
    category: 'General',
    is_active: true
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return comments.filter(item =>
      (item.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.comment_text || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.category || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [comments, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setView('form');
  };

  const handleEdit = (row: any) => {
    setForm({
      ...row
    });
    setEditingId(row.id);
    setView('form');
  };

  const handleDelete = (row: any) => {
    setModal({
      show: true,
      title: 'Delete Comment',
      message: `Are you sure you want to delete the comment "${row.title}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/exam-comments/${row.id}`);
          setComments(comments.filter(c => c.id !== row.id));
          setAlertMsg({ show: true, type: 'success', message: 'Comment deleted successfully!' });
        } catch (err: any) {
          console.error("Failed to delete comment", err);
          setAlertMsg({ show: true, type: 'error', message: err.message || 'Failed to delete comment.' });
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.comment_text.trim()) { 
       setAlertMsg({ show: true, type: 'error', message: 'Title and Comment Text are required.' });
       return; 
    }

    try {
      if (editingId) {
        await apiClient.put(`/api/exam-comments/${editingId}`, form);
      } else {
        await apiClient.post('/api/exam-comments', form);
      }
      fetchComments();
      setView('list');
      setForm(emptyForm);
      setAlertMsg({ show: true, type: 'success', message: `Comment ${editingId ? 'updated' : 'created'} successfully!` });
    } catch (err: any) {
      console.error("Failed to save comment", err);
      setAlertMsg({ show: true, type: 'error', message: err.message || 'Failed to save comment.' });
    }
  };

  const columns = [
    { key: 'title', label: 'TITLE', width: 200 },
    { key: 'category', label: 'CATEGORY', width: 150 },
    { key: 'comment_text', label: 'COMMENT TEXT' },
    {
      key: 'is_active',
      label: 'STATUS',
      width: 100,
      align: 'center',
      render: (row: any) => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      )
    }
  ];

  if (view === 'form') {
    return (
      <div className="module-container">
        {/* Simple Page Header inside module container */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', background: 'white' }}>
          <h2 style={{ margin: 0, fontSize: '18px', color: '#1e293b' }}>
            {editingId ? 'Edit Comment' : 'Add New Comment'}
          </h2>
        </div>

        <div className="form-section animate-fadeIn" style={{ background: '#fff', padding: '24px 20px', borderRadius: '0 0 8px 8px' }}>
          <form onSubmit={handleSave}>
            {/* Row 1: Title, Category */}
            <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Title <span style={{ color: 'red' }}>*</span></label>
                <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Excellent Performance" />
              </div>
              <div className="form-group" style={{ width: '250px' }}>
                <label>Category</label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  <option value="Academic">Academic</option>
                  <option value="Behavioral">Behavioral</option>
                  <option value="General">General</option>
                  <option value="Improvement">Improvement Needed</option>
                </select>
              </div>
            </div>

            {/* Row 2: Comment Text */}
            <div className="form-row" style={{ marginBottom: '24px' }}>
              <div className="form-group" style={{ width: '100%' }}>
                <label>Comment Text <span style={{ color: 'red' }}>*</span></label>
                <textarea
                  rows={3}
                  value={form.comment_text}
                  onChange={e => setForm({ ...form, comment_text: e.target.value })}
                  style={{ width: '100%', resize: 'vertical' }}
                  required
                  placeholder="Enter the full sentence that will appear on the report card..."
                />
              </div>
            </div>

            {/* Buttons */}
            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setView('list')}>Back to List</button>
              <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
              <Button type="submit" variant="primary">{editingId ? 'Update' : 'Save'}</Button>
            </div>
          </form>

          <AlertModal
            show={alertMsg.show}
            type={alertMsg.type}
            message={alertMsg.message}
            onConfirm={() => setAlertMsg({ ...alertMsg, show: false })}
            onClose={() => setAlertMsg({ ...alertMsg, show: false })}
            showCancel={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="module-container">
      <div className="tab-content animate-fadeIn" style={{ padding: '5px 20px 0 20px' }}>
        <TableControls
          searchValue={search}
          onSearchChange={setSearch}
          showEntries={entries}
          onEntriesChange={setEntries}
          onAddClick={handleAdd}
          addButtonLabel="+ Add Comment"
          data={filtered}
          columns={columns}
          title="Comment_List"
        />

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          loading={loading}
          pagination={{
            current: currentPage,
            total: Math.ceil(filtered.length / entries),
            perPage: entries,
            onChange: setCurrentPage
          }}
        />

        <ConfirmModal
          show={modal.show}
          title={modal.title}
          message={modal.message}
          onConfirm={modal.action}
          onCancel={() => setModal({ ...modal, show: false })}
        />
        
        <AlertModal
          show={alertMsg.show}
          type={alertMsg.type}
          message={alertMsg.message}
          onConfirm={() => setAlertMsg({ ...alertMsg, show: false })}
          onClose={() => setAlertMsg({ ...alertMsg, show: false })}
          showCancel={false}
        />
      </div>
    </div>
  );
};

export default CommentSetupPage;
