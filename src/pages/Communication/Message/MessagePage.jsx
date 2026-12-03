import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  MessageSquare, Search, Send, Plus, Paperclip, CheckCheck,
  X, User, Users, Building, FileText, Trash2
} from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import SearchableSelect from '../../../components/SearchableSelect';
import { Spinner } from '../../../components/ui/Spinner';
import { getAuthToken, getCurrentRole, getCurrentUser } from '../../../utils/authUtils';
import { getSocket } from '../../../utils/socket';
import './Message.css';

const RECIPIENT_TYPES = [
  'Individual Student',
  'Individual Teacher',
  'Class / Section',
  'Department',
];

// Plain Teacher only: Admin + their own students — matches the server-side
// restriction in messages.js exactly. Coordinator/Accountant keep the full
// RECIPIENT_TYPES list above (they're not scoped this way).
const TEACHER_RECIPIENT_TYPES = ['Admin', 'Individual Student'];

const getAuthHeader = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const MessagePage = () => {
  // ── State ─────────────────────────────────────────────────────────────────
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId]   = useState(null);
  const [messages, setMessages]           = useState([]);
  const [loadingConv, setLoadingConv]     = useState(true);
  const [loadingMsg, setLoadingMsg]       = useState(false);
  const [filterType, setFilterType]       = useState('all'); // all, direct, group
  const [search, setSearch]               = useState('');
  const [inputText, setInputText]         = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  // ── Compose Modal State ───────────────────────────────────────────────────
  const [showCompose, setShowCompose]     = useState(false);
  const [recipientsData, setRecipientsData] = useState({ students: [], teachers: [], classes: [], departments: [] });
  const [selectedType, setSelectedType]   = useState('Individual Student');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeText, setComposeText]     = useState('');
  const [composeAttachment, setComposeAttachment] = useState('');
  const [sendingCompose, setSendingCompose] = useState(false);
  const [composeError, setComposeError]   = useState('');

  // conv_id → photo URL for recipients that have a photo
  const [photoMap, setPhotoMap] = useState({});

  const [alert, setAlert]                 = useState({ show: false, title: '', message: '', type: 'success' });
  const fileInputRef                      = useRef(null);
  const feedEndRef                        = useRef(null);

  const showAlert = (title, message, type = 'success') => setAlert({ show: true, title, message, type });

  // ── Fetch Conversations ───────────────────────────────────────────────────
  const fetchConversations = useCallback(async () => {
    try {
      const params = new URLSearchParams({ search });
      const res = await fetch(`${API_URL}/api/messages/conversations?${params}`, { headers: getAuthHeader() });
      if (!res.ok) throw new Error('Failed to load conversations');
      const data = await res.json();
      setConversations(data || []);

      if (data.length > 0 && !activeConvId) {
        setActiveConvId(data[0].conversation_id);
      }
    } catch (err) {
      console.error('[Messages] fetchConversations error:', err);
    } finally {
      setLoadingConv(false);
    }
  }, [search, activeConvId]);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);

  // ── Fetch Message History for Active Conversation ─────────────────────────
  const fetchHistory = useCallback(async (convId) => {
    if (!convId) return;
    setLoadingMsg(true);
    try {
      const res = await fetch(`${API_URL}/api/messages/history?conversation_id=${encodeURIComponent(convId)}`, {
        headers: getAuthHeader(),
      });
      if (!res.ok) throw new Error('Failed to load messages');
      const data = await res.json();
      setMessages(data || []);
    } catch (err) {
      console.error('[Messages] fetchHistory error:', err);
    } finally {
      setLoadingMsg(false);
    }
  }, []);

  useEffect(() => {
    if (activeConvId) {
      fetchHistory(activeConvId);
    }
  }, [activeConvId, fetchHistory]);

  // Real-time incoming messages over Socket.IO
  useEffect(() => {
    const socket = getSocket();
    const handleNewMessage = (msg) => {
      if (!msg) return;
      if (msg.conversation_id === activeConvId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      fetchConversations();
    };
    socket.on('message:new', handleNewMessage);
    return () => {
      socket.off('message:new', handleNewMessage);
    };
  }, [activeConvId, fetchConversations]);

  // Scroll to bottom on new messages
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Load Recipients for Compose Modal ──────────────────────────────────────
  const myRole = getCurrentRole();
  const myTeacherId = getCurrentUser()?.teacher_id;
  const isPlainTeacher = myRole === 'teacher';
  const isCoordinator = myRole === 'coordinator';
  const isAccountant = myRole === 'accountant';

  let effectiveRecipientTypes = RECIPIENT_TYPES;
  if (isPlainTeacher) {
    effectiveRecipientTypes = ['Admin', 'Coordinator', 'Class / Section', 'Individual Student'];
  } else if (isCoordinator) {
    effectiveRecipientTypes = ['Admin', 'Coordinator', 'Individual Teacher', 'Class / Section', 'Individual Student'];
  } else if (isAccountant) {
    effectiveRecipientTypes = ['Admin', 'Individual Teacher'];
  }

  const loadRecipients = async () => {
    try {
      if (isPlainTeacher || isCoordinator) {
        // Teachers/Coordinators get students and classes they are assigned to, and their coordinators.
        let classesUrl = `${API_URL}/api/teacher-portal/my-teaching-classes`;
        if (isCoordinator) {
           // For simplicity, coordinator gets classes they teach AND coordinate, or just coordinate?
           // The user says "all classes/sections they coordinate". Let's use my-coordinator-classes.
           classesUrl = `${API_URL}/api/teacher-portal/my-coordinator-classes`;
        }
        
        const classesRes = await fetch(classesUrl, { headers: getAuthHeader() });
        const classes = classesRes.ok ? await classesRes.json() : [];
        
        const seen = new Set();
        const allStudents = [];
        for (const c of classes) {
          const qs = new URLSearchParams({ class_id: c.class_id, ...(c.section_id ? { section_id: c.section_id } : {}) });
          const sRes = await fetch(`${API_URL}/api/teacher-portal/students?${qs}`, { headers: getAuthHeader() });
          const students = sRes.ok ? await sRes.json() : [];
          for (const s of students) {
            if (seen.has(s.id)) continue;
            seen.add(s.id);
            allStudents.push({
              id: `std_${s.id}`,
              name: `${s.first_name} ${s.last_name}`.trim(),
              photo: s.photo || null,
              type: 'Individual Student'
            });
          }
        }
        
        // Fetch coordinators
        const coordRes = await fetch(`${API_URL}/api/teacher-portal/my-coordinator`, { headers: getAuthHeader() });
        const coordinators = coordRes.ok ? await coordRes.json() : [];
        
        let allTeachers = [];
        if (isCoordinator) {
           const tRes = await fetch(`${API_URL}/api/messages/recipients`, { headers: getAuthHeader() });
           if (tRes.ok) {
              const td = await tRes.json();
              allTeachers = td.teachers || [];
           }
        }
        
        const coordRecipients = coordinators.map(c => ({
           id: `tch_${c.id}`,
           name: `${c.first_name} ${c.last_name} (Coordinator)`,
           photo: c.photo || null,
           type: 'Coordinator'
        }));
        
        const classRecipients = classes.map(c => ({
           id: `cls_${c.class_id}${c.section_id ? '_' + c.section_id : ''}`,
           name: `Class: ${c.class_name}${c.section_name ? ' - ' + c.section_name : ''}`,
           type: 'Class / Section'
        }));

        setRecipientsData({ 
           students: allStudents, 
           teachers: isCoordinator ? allTeachers : coordRecipients, 
           classes: classRecipients, 
           departments: [],
           coordinators: coordRecipients
        });
        
        if (effectiveRecipientTypes.length > 0) {
          setSelectedType(effectiveRecipientTypes[0]);
        }
        return;
      } else if (isAccountant) {
         const res = await fetch(`${API_URL}/api/messages/recipients`, { headers: getAuthHeader() });
         if (res.ok) {
           const data = await res.json();
           setRecipientsData({ ...data, students: [], classes: [], departments: [] });
           setSelectedType('Admin');
         }
         return;
      }

      const res = await fetch(`${API_URL}/api/messages/recipients`, { headers: getAuthHeader() });
      if (res.ok) {
        const data = await res.json();
        setRecipientsData(data);
        if (data.students && data.students.length > 0) {
          setSelectedRecipientId(data.students[0].id);
        }
      }
    } catch (err) {
      console.error('[Messages] loadRecipients error:', err);
    }
  };

  const openComposeModal = () => {
    loadRecipients();
    setComposeError('');
    setShowCompose(true);
  };

  // ── File Upload Handler ───────────────────────────────────────────────────
  const handleFileUpload = async (e, isCompose = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_URL}/api/messages/upload`, {
        method: 'POST',
        headers: getAuthHeader(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      if (isCompose) {
        setComposeAttachment(data.url);
      } else {
        setAttachmentUrl(data.url);
      }
    } catch (err) {
      showAlert('Error', err.message || 'File upload failed', 'error');
    }
  };

  // ── Send Message in Current Chat ──────────────────────────────────────────
  const handleSendMessage = async () => {
    if (!inputText.trim() && !attachmentUrl) return;
    if (!activeConvId) return;

    const currentConv = conversations.find(c => c.conversation_id === activeConvId);

    try {
      const bodyData = {
        conversation_id: activeConvId,
        // Only Admin's own portal actually needs these — the server derives
        // sender identity itself for teacher/coordinator/accountant senders
        // (see POST /api/messages) and ignores whatever is sent here, but
        // hardcoding 'Admin' unconditionally was misleading and made this
        // payload lie about who's sending from the Teacher Portal.
        ...(myRole === 'admin' ? { sender_name: 'Admin', sender_role: 'Admin' } : {}),
        recipient_type: currentConv?.recipient_type || 'Group',
        recipient_id: currentConv?.recipient_id || 'all',
        recipient_name: currentConv?.recipient_name || 'Recipient',
        message_text: inputText.trim(),
        attachment_url: attachmentUrl || null,
      };

      const res = await fetch(`${API_URL}/api/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify(bodyData),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to send message');
      setInputText('');
      setAttachmentUrl('');
      fetchHistory(activeConvId);
      fetchConversations();
    } catch (err) {
      showAlert('Error', err.message, 'error');
    }
  };

  // ── Send Message in Compose Modal ─────────────────────────────────────────
  const handleSendCompose = async () => {
    if (!composeText.trim()) {
      setComposeError('Message text is required');
      return;
    }

    setSendingCompose(true);
    setComposeError('');

    try {
      let recipientName = 'Recipient';
      let convId;
      let payloadRecipientType = selectedType;
      let payloadRecipientId = selectedRecipientId;

      if (selectedType === 'Admin') {
        recipientName = 'Admin';
        // Matches exactly what the backend derives when it translates
        // 'Admin' → recipient_type: 'Individual Teacher', recipient_id: own id
        // — computing it here too so the UI can jump straight to the thread
        // without waiting on the response.
        convId = `conv_individual_teacher_${myTeacherId}`;
        payloadRecipientId = null;
      } else {
        let rList = [];
        if (selectedType === 'Individual Student') rList = recipientsData.students || [];
        else if (selectedType === 'Individual Teacher') rList = recipientsData.teachers || [];
        else if (selectedType === 'Coordinator')        rList = recipientsData.coordinators || [];
        else if (selectedType === 'Class / Section')    rList = recipientsData.classes || [];
        else if (selectedType === 'Department')         rList = recipientsData.departments || [];

        const found = rList.find(r => String(r.id) === String(selectedRecipientId));
        if (found) recipientName = found.name;

        convId = `conv_${selectedType.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${selectedRecipientId || Date.now()}`;

        // Store photo for avatar display
        if (found && found.photo) {
          setPhotoMap(prev => ({ ...prev, [convId]: found.photo }));
        }
      }

      const res = await fetch(`${API_URL}/api/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({
          conversation_id: convId,
          recipient_type: payloadRecipientType,
          recipient_id: payloadRecipientId,
          recipient_name: recipientName,
          subject: composeSubject || null,
          message_text: composeText.trim(),
          attachment_url: composeAttachment || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');

      // The server is the source of truth for conversation_id — for
      // 'Individual Teacher' (and 'Coordinator', which the backend folds
      // into the same shared thread) it derives this from the normalized
      // numeric teacher id, which can differ from our client-side guess
      // above (built from the type-prefixed option id, e.g. "tch_5").
      // Using our guess here would point the UI at an empty/wrong thread
      // right after a successful send.
      const realConvId = data.conversation_id || convId;
      if (realConvId !== convId && photoMap[convId]) {
        setPhotoMap(prev => ({ ...prev, [realConvId]: prev[convId] }));
      }

      setShowCompose(false);
      setComposeText('');
      setComposeSubject('');
      setComposeAttachment('');
      setActiveConvId(realConvId);
      fetchConversations();
      fetchHistory(realConvId);
      showAlert('Success', 'Message sent successfully.');
    } catch (err) {
      setComposeError(err.message);
    } finally {
      setSendingCompose(false);
    }
  };

  const activeConv = conversations.find(c => c.conversation_id === activeConvId) || conversations[0];

  // ── Avatar helper ───────────────────────────────────────────────────────────
  const MsgAvatar = ({ conv, size = 38, className = '' }) => {
    const photo = conv ? photoMap[conv.conversation_id] : null;
    const isGroup = conv && (conv.recipient_type?.includes('Class') || conv.recipient_type?.includes('Department'));
    const initial = conv ? (conv.recipient_name || 'U').charAt(0).toUpperCase() : 'U';
    if (photo) {
      return (
        <img
          src={`${API_URL}${photo}`}
          alt={initial}
          className={`msg-avatar ${className}`}
          style={{
            width: size, height: size, borderRadius: '50%',
            objectFit: 'cover', flexShrink: 0,
            border: '2px solid var(--primary-light, #e0e7ff)'
          }}
          onError={e => {
            e.target.style.display = 'none';
            e.target.nextSibling && (e.target.nextSibling.style.display = 'flex');
          }}
        />
      );
    }
    return <div className={`msg-avatar ${isGroup ? 'group' : ''} ${className}`}>{initial}</div>;
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="module-container" style={{ padding: '0 16px 16px' }}>
      <div className="msg-layout">

        {/* ── Left Sidebar (Conversations) ────────────────────────────── */}
        <div className="msg-sidebar">
          <div className="msg-sidebar-header">
            <div className="msg-sidebar-top">
              <span className="msg-sidebar-title">Messages</span>
              <button className="msg-compose-btn" onClick={openComposeModal}>
                <Plus size={14} /> New Message
              </button>
            </div>
            <div className="msg-search-box">
              <Search size={14} color="#64748b" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="msg-conv-list">
            {loadingConv ? (
              <div style={{ padding: '20px', display: 'flex', justifyContent: 'center' }}><Spinner size="sm" text="Loading..." /></div>
            ) : conversations.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>No conversations yet</div>
            ) : (
              conversations.map(c => {
                const isGroup = c.recipient_type.includes('Class') || c.recipient_type.includes('Department');
                const initial = (c.recipient_name || 'U').charAt(0).toUpperCase();

                return (
                  <div
                    key={c.conversation_id}
                    className={`msg-conv-item ${activeConvId === c.conversation_id ? 'active' : ''}`}
                    onClick={() => setActiveConvId(c.conversation_id)}
                  >
                  <MsgAvatar conv={c} />
                  <div className="msg-conv-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="msg-conv-name">{c.recipient_name}</span>
                        {c.last_time && (
                          <span className="msg-conv-time">
                            {new Date(c.last_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <div className="msg-conv-snippet">
                        {c.last_sender ? `${c.last_sender}: ` : ''}{c.last_message || 'No messages'}
                      </div>
                    </div>
                    {c.unread_count > 0 && (
                      <span className="msg-unread-badge">{c.unread_count}</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ── Right Chat Feed Pane ────────────────────────────────────── */}
        <div className="msg-chat-pane">
          {activeConv ? (
            <>
              {/* Chat Header */}
              <div className="msg-chat-header">
                <div className="msg-chat-recipient">
                  <MsgAvatar conv={activeConv} size={40} />
                  <div>
                    <div className="msg-chat-name">{activeConv.recipient_name}</div>
                    <div className="msg-chat-type">{activeConv.recipient_type}</div>
                  </div>
                </div>
              </div>

              {/* Chat Messages Stream */}
              <div className="msg-feed">
                {loadingMsg ? (
                  <Spinner container text="Loading messages..." />
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', margin: 'auto' }}>
                    No message history. Write your first message below!
                  </div>
                ) : (
                  messages.map(m => {
                    // Whether "I" sent this message depends on who's actually
                    // logged in — this page is shared by the Admin portal and
                    // the Teacher Portal (teacher/coordinator/accountant), so
                    // it can't assume the viewer is always Admin. Admin
                    // messages are always stored with sender_role 'Admin';
                    // every other sender's messages are stored with their own
                    // numeric teacher_id as sender_id (server-derived, see
                    // POST /api/messages), so match on identity, not a
                    // hardcoded role string.
                    const isMe = myRole === 'admin'
                      ? m.sender_role === 'Admin'
                      : myTeacherId != null && String(m.sender_id) === String(myTeacherId);
                    const timeStr = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    return (
                      <div key={m.id} className={`msg-bubble-wrap ${isMe ? 'me' : 'other'}`}>
                        {!isMe && <span className="msg-sender-name">{m.sender_name} ({m.sender_role})</span>}
                        <div className="msg-bubble">
                          {m.subject && <div style={{ fontWeight: 700, marginBottom: 4 }}>{m.subject}</div>}
                          <div>{m.message_text}</div>

                          {m.attachment_url && (
                            <div style={{ marginTop: 8, fontSize: '12px' }}>
                              <a
                                href={m.attachment_url.startsWith('http') ? m.attachment_url : `${API_URL}${m.attachment_url}`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ color: isMe ? '#e0f2fe' : '#2563eb', textDecoration: 'underline' }}
                              >
                                📎 View Attachment
                              </a>
                            </div>
                          )}
                        </div>
                        <div className="msg-bubble-meta">
                          <span>{timeStr}</span>
                          {isMe && <CheckCheck size={14} color={m.is_read ? '#60a5fa' : '#cbd5e1'} />}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={feedEndRef} />
              </div>

              {/* Message Composer Bar */}
              <div className="msg-input-area">
                {attachmentUrl && (
                  <div style={{ fontSize: '12px', color: '#2563eb', display: 'flex', alignItems: 'center', gap: 6 }}>
                    📎 Attached: {attachmentUrl.split('/').pop()}
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626' }}
                      onClick={() => setAttachmentUrl('')}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                <div className="msg-input-row">
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={e => handleFileUpload(e, false)}
                  />
                  <button
                    type="button"
                    className="msg-attach-btn"
                    title="Attach File"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip size={16} />
                  </button>

                  <input
                    type="text"
                    className="msg-text-input"
                    placeholder="Type your message..."
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                  />

                  <button type="button" className="msg-send-btn" onClick={handleSendMessage}>
                    <Send size={14} /> Send
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#94a3b8' }}>
              Select or compose a conversation to start messaging
            </div>
          )}
        </div>
      </div>

      {/* ── Compose Modal ─────────────────────────────────────────────────── */}
      {showCompose && (
        <div className="msg-modal-overlay" onClick={() => setShowCompose(false)}>
          <div className="msg-modal" onClick={e => e.stopPropagation()}>
            <div className="msg-modal-header">
              <h3>Compose New Message</h3>
              <button className="ann-modal-close" onClick={() => setShowCompose(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="msg-modal-body">
              {composeError && <div className="ann-error">{composeError}</div>}

              {/* Recipient Type */}
              <div className="ann-field">
                <label>Recipient Type *</label>
                <SearchableSelect
                  options={effectiveRecipientTypes.map(rt => ({ value: rt, label: rt === 'Admin' ? 'Admin' : rt }))}
                  value={selectedType}
                  onChange={val => {
                    setSelectedType(val);
                    setSelectedRecipientId('');
                  }}
                  placeholder="Select recipient type..."
                  hideSearch
                />
              </div>

              {/* Recipient Selector — not needed for Admin, there's only one */}
              {selectedType !== 'Admin' && (
                <div className="ann-field">
                  <label>Select Recipient *</label>
                  <SearchableSelect
                    options={(
                      selectedType === 'Individual Student' ? recipientsData.students :
                      selectedType === 'Individual Teacher' ? recipientsData.teachers :
                      selectedType === 'Coordinator'        ? recipientsData.coordinators :
                      selectedType === 'Class / Section'    ? recipientsData.classes  :
                      selectedType === 'Department'         ? recipientsData.departments : []
                    ).map(r => ({ value: r.id, label: r.name }))}
                    value={selectedRecipientId}
                    onChange={val => setSelectedRecipientId(val)}
                    placeholder="Search and select..."
                    searchPlaceholder="Search by name, ID, class..."
                    maxMenuHeight={240}
                  />
                </div>
              )}

              {/* Subject */}
              <div className="ann-field">
                <label>Subject <span className="ann-field-hint">(Optional)</span></label>
                <input
                  type="text"
                  placeholder="Enter message subject..."
                  value={composeSubject}
                  onChange={e => setComposeSubject(e.target.value)}
                />
              </div>

              {/* Message Content */}
              <div className="ann-field">
                <label>Message Content *</label>
                <textarea
                  rows={4}
                  placeholder="Write your message content..."
                  value={composeText}
                  onChange={e => setComposeText(e.target.value)}
                  style={{
                    padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px',
                    fontSize: '13.5px', outline: 'none', resize: 'vertical'
                  }}
                />
              </div>
            </div>

            <div className="msg-modal-footer">
              <button className="ann-btn-cancel" onClick={() => setShowCompose(false)}>Cancel</button>
              <button className="ann-btn-save" onClick={handleSendCompose} disabled={sendingCompose}>
                {sendingCompose ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(a => ({ ...a, show: false }))}
      />
    </div>
  );
};

export default MessagePage;