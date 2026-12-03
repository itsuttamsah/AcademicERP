// src/utils/socket.ts
//
// One shared Socket.IO connection for the whole app (Navbar bell,
// SchoolMailBox page, etc.) instead of every component opening its own.
// Connects lazily on first import and reconnects automatically on drop
// (socket.io-client's default behavior).

import { io, Socket } from 'socket.io-client';
import API_URL from '../config/api';
import { getAuthToken } from './authUtils';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      // Sent fresh on every (re)connect attempt — the backend uses it to
      // put this socket in the right room (`teacher:<id>` vs `admin`) so
      // real-time notifications are scoped the same way the REST endpoint
      // already is. getAuthToken() itself is context-aware (admin vs
      // teacher-portal token) based on the current URL.
      auth: (cb: (data: { token: string | null }) => void) => cb({ token: getAuthToken() }),
    });
  } else if (!socket.connected && getAuthToken()) {
    // Reconnect if a previous unauthenticated attempt was disconnected by the server
    socket.connect();
  }
  return socket;
}

export function reconnectSocket() {
  if (socket) {
    socket.disconnect();
    if (getAuthToken()) socket.connect();
  }
}

// ── Notification tone ────────────────────────────────────────────────────
// A short two-note chime synthesized with the Web Audio API — no audio
// file to bundle or go missing. Respects the "Notification Sound" toggle
// in Communication ▸ Setup ▸ Notifications (stored in localStorage).
export function isNotificationSoundEnabled(): boolean {
  const stored = localStorage.getItem('erp_notif_sound_enabled');
  return stored === null ? true : stored === 'true'; // default ON
}

let sharedAudioCtx: AudioContext | null = null;

export function playNotificationTone() {
  if (!isNotificationSoundEnabled()) return;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') ctx.resume();

    const playNote = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const startTime = ctx.currentTime + startOffset;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    };

    // Quick pleasant two-tone "ding-dong" style chime.
    playNote(880, 0, 0.16);
    playNote(1318.5, 0.1, 0.22);
  } catch (_) {
    // Never let a sound glitch break the notification flow.
  }
}
