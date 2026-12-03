import React, { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import JoditEditor from 'jodit-react';
import { useMinimalEditorConfig } from '../../../utils/editorConfig';
import { Mail, MessageSquare, Trash2, Send } from 'lucide-react';
import Button from '../../../components/ui/Button';

const FeedbackInbox = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  
  // Reply Modal State
  const [replyModal, setReplyModal] = useState({ show: false, row: null });
  const [replyData, setReplyData] = useState({ subject: '', message: '' });
  const [sendingReply, setSendingReply] = useState(false);
  const replyEditor = useRef(null);
  const replyMinimalConfig = useMinimalEditorConfig('Write your reply here...', 250);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/engagement/feedback`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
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

  const openReplyModal = (row) => {
    setReplyData({ subject: `Re: ${row.subject || 'Your Message'}`, message: '' });
    setReplyModal({ show: true, row });
  };

  const sendReply = async () => {
    if (!replyData.message.trim()) return;
    setSendingReply(true);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/engagement/feedback/${replyModal.row.id}/reply`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: replyData.subject, message: replyData.message })
      });
      if (res.ok) {
        setReplyModal({ show: false, row: null });
        setModal({ show: true, type: 'success', title: 'Reply Sent', message: `Reply sent successfully!` });
      }
    } catch {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to send reply.' });
    } finally {
      setSendingReply(false);
    }
  };

  const deleteItem = async (item) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Submission',
      message: `Are you sure you want to delete this message from ${item.name}?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/website/engagement/feedback/${item.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'created_at', label: 'DATE', width: 175, render: row => new Date(row.created_at).toLocaleString() },
    { key: 'name', label: 'SENDER', align: 'left' },
    { key: 'email', label: 'EMAIL', align: 'left' },
    { key: 'subject', label: 'SUBJECT', align: 'left' },
    { key: 'message', label: 'MESSAGE', align: 'left', render: row => (
      <div style={{ maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(row.message || '') }} />
    )}
  ];

  const filtered = items.filter(i => 
    `${i.name} ${i.email} ${i.subject}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <TableControls
          searchValue={search}
          onSearchChange={setSearch}
          title="Submissions_Inbox"
        />
        <DataTable columns={columns} rows={filtered} onReply={openReplyModal} onDelete={deleteItem} totalCount={filtered.length} />
      </div>

      {replyModal.show && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: '8px', width: '600px', maxWidth: '95vw', overflow: 'hidden' }}>
            <div style={{ background: '#0583ad', padding: '15px 20px', color: '#fff', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: '700' }}>Reply to Message</span>
              <button onClick={() => setReplyModal({ show: false, row: null })} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ padding: '20px' }}>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>To</label>
                <div style={{ padding: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px' }}>{replyModal.row.name} &lt;{replyModal.row.email}&gt;</div>
              </div>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Subject</label>
                <input type="text" value={replyData.subject} onChange={e => setReplyData({...replyData, subject: e.target.value})} style={{ width: '100%', padding: '10px', border: '1px solid #e2e8f0', borderRadius: '4px' }} />
              </div>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Message</label>
                <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                  <JoditEditor ref={replyEditor} value={replyData.message} config={replyMinimalConfig} onBlur={newContent => setReplyData({...replyData, message: newContent})} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <Button onClick={() => setReplyModal({ show: false, row: null })} variant="outline">Cancel</Button>
                <Button onClick={sendReply} disabled={sendingReply} variant="primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Send size={16} /> {sendingReply ? 'Sending...' : 'Send Reply'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default FeedbackInbox;
