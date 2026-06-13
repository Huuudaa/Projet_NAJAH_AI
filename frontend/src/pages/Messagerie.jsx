import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/UI/Card';
import Badge from '../components/UI/Badge';
import Spinner from '../components/UI/Spinner';
import { displayStudentName, makeAnonymousId } from '../utils/anonymize';

const COLORS = {
  primary: '#7B9EC7',
  success: '#8BB5A5',
  danger: '#D4848A',
  bg: '#F8F6F3',
};

const styles = {
  page: { fontFamily: "'Inter', sans-serif" },
  layout: {
    display: 'grid',
    gridTemplateColumns: '320px 1fr',
    gap: '20px',
    minHeight: '520px',
  },
  roomList: { display: 'flex', flexDirection: 'column', gap: '8px' },
  roomItem: (active) => ({
    padding: '12px 14px',
    borderRadius: '8px',
    border: `1.5px solid ${active ? COLORS.primary : '#E2E8F0'}`,
    backgroundColor: active ? '#F0F5FB' : 'white',
    cursor: 'pointer',
  }),
  chatPanel: {
    display: 'flex',
    flexDirection: 'column',
    height: '520px',
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px',
    backgroundColor: '#FAFAFA',
    borderRadius: '8px',
    marginBottom: '12px',
  },
  bubble: (mine) => ({
    maxWidth: '75%',
    marginBottom: '10px',
    marginLeft: mine ? 'auto' : 0,
    marginRight: mine ? 0 : 'auto',
    padding: '10px 14px',
    borderRadius: mine ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
    backgroundColor: mine ? COLORS.primary : 'white',
    color: mine ? 'white' : '#2D3748',
    border: mine ? 'none' : '1px solid #E2E8F0',
    fontSize: '14px',
    lineHeight: 1.5,
  }),
  inputRow: {
    display: 'flex',
    gap: '10px',
  },
  input: {
    flex: 1,
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    outline: 'none',
  },
  sendBtn: {
    padding: '10px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.primary,
    color: 'white',
    fontWeight: '600',
    cursor: 'pointer',
  },
  resolveBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: `1.5px solid ${COLORS.success}`,
    backgroundColor: 'white',
    color: COLORS.success,
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
  },
};

export default function Messagerie() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const messagesEndRef = useRef(null);

  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [roomMeta, setRoomMeta] = useState(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const isProf = user?.role === 'professeur';
  const anonId = !isProf && user?.user_id ? makeAnonymousId(user.user_id) : null;

  const fetchRooms = useCallback(async (silent = false) => {
    if (!silent) setLoadingRooms(true);
    try {
      const res = await api.get('/api/chat/rooms');
      setRooms(res.data || []);
    } catch (err) {
      if (!silent) setError(err?.response?.data?.error || 'Erreur lors du chargement des conversations.');
    } finally {
      if (!silent) setLoadingRooms(false);
    }
  }, []);

  const fetchMessages = useCallback(async (roomId, silent = false) => {
    if (!roomId) return;
    if (!silent) setLoadingMessages(true);
    setError('');
    try {
      const res = await api.get(`/api/chat/rooms/${roomId}/messages`);
      setMessages(res.data?.messages || []);
      setRoomMeta(res.data?.room || null);
    } catch (err) {
      if (!silent) setError(err?.response?.data?.error || 'Erreur lors du chargement des messages.');
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);

  useEffect(() => {
    const roomParam = searchParams.get('room');
    if (roomParam) {
      setActiveRoomId(Number(roomParam));
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeRoomId) fetchMessages(activeRoomId);
  }, [activeRoomId, fetchMessages]);

  // Rafraîchissement automatique en arrière-plan toutes les 4 secondes
  useEffect(() => {
    const interval = setInterval(() => {
      fetchRooms(true);
      if (activeRoomId) {
        fetchMessages(activeRoomId, true);
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [activeRoomId, fetchRooms, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectRoom = (roomId) => {
    setActiveRoomId(roomId);
    setSearchParams({ room: String(roomId) });
  };

  const handleSend = async () => {
    if (!draft.trim() || !activeRoomId) return;
    setSending(true);
    try {
      await api.post(`/api/chat/rooms/${activeRoomId}/messages`, { content: draft.trim() });
      setDraft('');
      await fetchMessages(activeRoomId);
      await fetchRooms();
    } catch (err) {
      setError(err?.response?.data?.error || "Impossible d'envoyer le message.");
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async () => {
    if (!activeRoomId || !isProf) return;
    try {
      await api.post(`/api/chat/rooms/${activeRoomId}/resolve`);
      await fetchMessages(activeRoomId);
      await fetchRooms();
    } catch (err) {
      setError(err?.response?.data?.error || 'Erreur lors de la resolution.');
    }
  };

  const activeRoom = rooms.find((r) => r.room_id === activeRoomId);

  return (
    <div style={styles.page}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '26px', color: '#2D3748' }}>Messagerie pédagogique</h1>
          <p style={{ margin: '6px 0 0', color: '#718096', fontSize: '14px' }}>
            {isProf
              ? 'Contactez les etudiants concernes par une alerte et donnez-leur des conseils.'
              : 'Recevez les remarques et conseils de vos professeurs.'}
          </p>
          {!isProf && anonId && (
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: '#EDF3FB', border: '1px solid #C3D7EE',
              borderRadius: 6, padding: '3px 10px', marginTop: 6,
              fontSize: 12, color: '#3A5A80',
            }}>
              <span>🔒</span>
              <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{anonId}</span>
              <span style={{ color: '#718096' }}>— votre ID anonyme vu par le professeur</span>
            </div>
          )}
        </div>
        {isProf && (
          <button
            type="button"
            style={{ ...styles.sendBtn, backgroundColor: 'white', color: COLORS.primary, border: `1.5px solid ${COLORS.primary}` }}
            onClick={() => navigate('/alertes')}
          >
            Voir les alertes
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: '12px 16px', backgroundColor: '#FEE2E2', color: '#B91C1C', borderRadius: '8px', marginBottom: '16px' }}>
          {error}
        </div>
      )}

      <div style={styles.layout}>
        <Card>
          <h3 style={{ margin: '0 0 12px', fontSize: '15px' }}>Conversations</h3>
          {loadingRooms ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '24px' }}><Spinner /></div>
          ) : rooms.length === 0 ? (
            <p style={{ color: '#718096', fontSize: '14px' }}>
              {isProf ? 'Aucune conversation. Ouvrez une discussion depuis une alerte.' : 'Aucun message pour le moment.'}
            </p>
          ) : (
            <div style={styles.roomList}>
              {rooms.map((room) => (
                <button
                  key={room.room_id}
                  type="button"
                  style={{ ...styles.roomItem(room.room_id === activeRoomId), textAlign: 'left' }}
                  onClick={() => selectRoom(room.room_id)}
                >
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#2D3748' }}>
                    {isProf ? displayStudentName(room) : (room.prof_name || 'Professeur')}
                  </div>
                  <div style={{ fontSize: '12px', color: '#718096', marginTop: '4px' }}>
                    {room.course_title || room.subject || 'Echange pedagogique'}
                  </div>
                  <div style={{ marginTop: '6px' }}>
                    <Badge variant={room.status === 'resolved' ? 'success' : 'warning'}>
                      {room.status === 'resolved' ? 'Resolu' : 'En cours'}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card>
          {!activeRoomId ? (
            <div style={{ color: '#718096', fontSize: '14px', padding: '40px 20px', textAlign: 'center' }}>
              Selectionnez une conversation pour afficher les messages.
            </div>
          ) : (
            <div style={styles.chatPanel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div>
                  <strong style={{ fontSize: '15px' }}>
                    {isProf ? displayStudentName(activeRoom || roomMeta) : (activeRoom?.prof_name || 'Professeur')}
                  </strong>
                  <div style={{ fontSize: '12px', color: '#718096', marginTop: '4px' }}>
                    {activeRoom?.course_title || roomMeta?.subject || 'Matiere non specifiee'}
                  </div>
                </div>
                {isProf && roomMeta?.status !== 'resolved' && (
                  <button type="button" style={styles.resolveBtn} onClick={handleResolve}>
                    Marquer comme resolu
                  </button>
                )}
              </div>

              <div style={styles.messages}>
                {loadingMessages ? (
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}><Spinner /></div>
                ) : messages.length === 0 ? (
                  <p style={{ color: '#718096', fontSize: '14px', textAlign: 'center' }}>
                    Aucun message. Commencez la conversation.
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.message_id} style={styles.bubble(msg.is_mine)}>
                      <div>{msg.content}</div>
                      <div style={{ fontSize: '11px', opacity: 0.75, marginTop: '4px' }}>
                        {msg.created_at ? new Date(msg.created_at).toLocaleString('fr-FR') : ''}
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {roomMeta?.status !== 'resolved' ? (
                <div style={styles.inputRow}>
                  <input
                    style={styles.input}
                    placeholder="Ecrivez votre message..."
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                    disabled={sending}
                  />
                  <button type="button" style={styles.sendBtn} onClick={handleSend} disabled={sending || !draft.trim()}>
                    {sending ? 'Envoi...' : 'Envoyer'}
                  </button>
                </div>
              ) : (
                <div style={{ padding: '12px', backgroundColor: '#F0FAF6', borderRadius: '8px', color: '#1F5C45', fontSize: '14px' }}>
                  Cette conversation est resolue. Le probleme a ete traite par le professeur.
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
