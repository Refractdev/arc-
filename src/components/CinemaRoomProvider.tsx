import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Peer, type DataConnection } from 'peerjs';
import type { MediaItem } from '../types';
import { getSharedPositionMs, toCinemaTitle, type CinemaAction, type CinemaReaction, type CinemaRoomSnapshot, type CinemaScreening } from '../services/cinemaRoom';

interface PresenceSeat { userId: string; displayName: string; ready: boolean; mediaReady: boolean; buffering: boolean; }
interface Whisper { id: string; userId: string; displayName: string; text: string; }
interface CinemaIdentity { id: string; displayName: string; }
interface RoomContextValue {
  room: CinemaRoomSnapshot | null; presence: PresenceSeat[]; reactions: CinemaReaction[]; whispers: Whisper[];
  screenings: CinemaScreening[]; connected: boolean; error: string; serverNowMs: number; isHost: boolean;
  localOffsetSeconds: number; sharedPositionMs: number; identity: CinemaIdentity; hasCustomName: boolean;
  setDisplayName: (name: string) => void; setLocalOffsetSeconds: (value: number) => void;
  createRoom: (item: MediaItem, season?: number, episode?: number) => Promise<void>;
  changeRoomTitle: (item: MediaItem, season?: number, episode?: number) => Promise<void>;
  joinByCode: (code: string) => Promise<void>; setReady: (ready: boolean) => Promise<void>;
  beginCountdown: () => Promise<void>; sendAction: (action: CinemaAction, positionMs?: number, season?: number, episode?: number) => Promise<void>;
  sendReaction: (emoji: string, positionMs: number) => Promise<void>; sendWhisper: (text: string) => Promise<void>;
  startIntermission: (seconds: number) => Promise<void>; resumeFromIntermission: () => Promise<void>;
  finishScreening: () => Promise<void>; refresh: () => Promise<void>;
  setMediaReady: (ready: boolean) => void; setBuffering: (buffering: boolean) => void;
}

type RoomMessage =
  | { type: 'join'; id: string; displayName: string }
  | { type: 'snapshot'; snapshot: CinemaRoomSnapshot; senderId: string }
  | { type: 'presence'; seat: PresenceSeat }
  | { type: 'reaction'; reaction: CinemaReaction }
  | { type: 'whisper'; message: Whisper }
  | { type: 'end' };

const RoomContext = createContext<RoomContextValue | null>(null);
const RoomActionsContext = createContext<Pick<RoomContextValue, 'setMediaReady' | 'setBuffering'> | null>(null);
const EMOJIS = ['❤️', '😂', '😮', '😭', '👏', '🔥'];
const ROOM_CODE_LENGTH = 12;
const SCREENING_KEY = 'arc-cinema-screenings-v1';
const NAME_KEY = 'arc-cinema-display-name-v1';
const ID_KEY = 'arc-cinema-peer-id-v1';

function randomRoomCode() { return crypto.randomUUID().replace(/-/g, '').slice(0, ROOM_CODE_LENGTH).toUpperCase(); }
function readScreenings(): CinemaScreening[] {
  try { return JSON.parse(localStorage.getItem(SCREENING_KEY) || '[]') as CinemaScreening[]; } catch { return []; }
}
function makePlayback(serverNowMs: number) {
  return { revision: 0, is_playing: false, position_ms: 0, anchor_server_ms: serverNowMs, start_at: null, intermission_until: null, updated_at: new Date().toISOString(), server_now_ms: serverNowMs };
}

export const CinemaRoomProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [room, setRoom] = useState<CinemaRoomSnapshot | null>(null);
  const roomRef = useRef<CinemaRoomSnapshot | null>(null);
  const [presence, setPresence] = useState<PresenceSeat[]>([]);
  const presenceRef = useRef<PresenceSeat[]>([]);
  const [reactions, setReactions] = useState<CinemaReaction[]>([]);
  const [whispers, setWhispers] = useState<Whisper[]>([]);
  const [screenings, setScreenings] = useState<CinemaScreening[]>(() => readScreenings());
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [clockNowMs, setClockNowMs] = useState(() => Date.now());
  const [localOffsetSeconds, setOffset] = useState(0);
  const [displayName, setName] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const [identityId] = useState(() => {
    const existing = localStorage.getItem(ID_KEY);
    if (existing) return existing;
    const next = crypto.randomUUID();
    localStorage.setItem(ID_KEY, next);
    return next;
  });
  const peerRef = useRef<Peer | null>(null);
  const connectionRef = useRef<DataConnection | null>(null);
  const hostRef = useRef(false);
  const localReadyRef = useRef(false);
  const mediaReadyRef = useRef(false);
  const bufferingRef = useRef(false);
  const identity: CinemaIdentity = useMemo(() => ({ id: identityId, displayName: displayName.trim() || `Viewer ${identityId.slice(0, 4).toUpperCase()}` }), [identityId, displayName]);
  const serverNowMs = clockNowMs + serverOffsetMs;
  const sharedPositionMs = room ? getSharedPositionMs(room.playback, serverNowMs) : 0;

  const commitRoom = useCallback((next: CinemaRoomSnapshot | null) => {
    roomRef.current = next;
    setRoom(next);
  }, []);
  const updatePresence = useCallback((next: PresenceSeat[]) => { presenceRef.current = next; setPresence(next); }, []);
  const sendMessage = useCallback((message: RoomMessage) => {
    const connection = connectionRef.current;
    if (connection?.open) connection.send(message);
  }, []);
  const closePeer = useCallback(() => {
    connectionRef.current?.close();
    connectionRef.current = null;
    peerRef.current?.destroy();
    peerRef.current = null;
    hostRef.current = false;
    setConnected(false);
  }, []);

  const adoptSnapshot = useCallback((snapshot: CinemaRoomSnapshot) => {
    if (!snapshot?.room?.id || !snapshot.playback) return;
    setServerOffsetMs(snapshot.playback.server_now_ms - Date.now());
    commitRoom(snapshot);
    setError('');
  }, [commitRoom]);

  const publishSnapshot = useCallback((next: CinemaRoomSnapshot) => {
    adoptSnapshot(next);
    sendMessage({ type: 'snapshot', snapshot: next, senderId: identityId });
  }, [adoptSnapshot, sendMessage, identityId]);

  const publishPresence = useCallback((patch: Partial<PresenceSeat>) => {
    const seat: PresenceSeat = {
      userId: identityId, displayName: identity.displayName,
      ready: patch.ready ?? localReadyRef.current,
      mediaReady: patch.mediaReady ?? mediaReadyRef.current,
      buffering: patch.buffering ?? bufferingRef.current,
    };
    updatePresence([...presenceRef.current.filter((entry) => entry.userId !== identityId), seat]);
    sendMessage({ type: 'presence', seat });
  }, [identityId, identity.displayName, sendMessage, updatePresence]);

  const receiveMessage = useCallback((message: unknown) => {
    if (!message || typeof message !== 'object' || !('type' in message)) return;
    const packet = message as RoomMessage;
    if (packet.type === 'join' && hostRef.current && roomRef.current) {
      const snapshot = roomRef.current;
      if (!snapshot.members.some((member) => member.user_id === packet.id)) {
        const member = { user_id: packet.id, display_name: packet.displayName, avatar: null, ready: false, joined_at: new Date().toISOString() };
        const next = { ...snapshot, members: [...snapshot.members, member] };
        publishSnapshot(next);
        updatePresence([...presenceRef.current, { userId: packet.id, displayName: packet.displayName, ready: false, mediaReady: false, buffering: false }]);
      } else sendMessage({ type: 'snapshot', snapshot, senderId: identityId });
      return;
    }
    if (packet.type === 'snapshot' && packet.senderId !== identityId) {
      const previous = roomRef.current;
      const changedTitle = Boolean(previous && (previous.room.title.id !== packet.snapshot.room.title.id || previous.room.episode?.season !== packet.snapshot.room.episode?.season || previous.room.episode?.episode !== packet.snapshot.room.episode?.episode));
      adoptSnapshot(packet.snapshot);
      if (changedTitle) {
        localReadyRef.current = false; mediaReadyRef.current = false; bufferingRef.current = false;
        updatePresence(packet.snapshot.members.map((member) => ({ userId: member.user_id, displayName: member.display_name || `Viewer ${member.user_id.slice(0, 4)}`, ready: false, mediaReady: false, buffering: false })));
      }
      return;
    }
    if (packet.type === 'presence') {
      updatePresence([...presenceRef.current.filter((entry) => entry.userId !== packet.seat.userId), packet.seat]);
      const current = roomRef.current;
      if (current) {
        const members = current.members.map((member) => member.user_id === packet.seat.userId ? { ...member, ready: packet.seat.ready } : member);
        if (!members.some((member) => member.user_id === packet.seat.userId) && current.members.length < 2) members.push({ user_id: packet.seat.userId, display_name: packet.seat.displayName, avatar: null, ready: packet.seat.ready, joined_at: new Date().toISOString() });
        const next = { ...current, members };
        commitRoom(next);
        if (hostRef.current) sendMessage({ type: 'snapshot', snapshot: next, senderId: identityId });
      }
      return;
    }
    if (packet.type === 'reaction') setReactions((rows) => rows.some((row) => row.id === packet.reaction.id) ? rows : [...rows, packet.reaction].slice(-300));
    if (packet.type === 'whisper') setWhispers((rows) => [...rows, packet.message].slice(-5));
    if (packet.type === 'end') { closePeer(); commitRoom(null); updatePresence([]); setReactions([]); setWhispers([]); }
  }, [adoptSnapshot, closePeer, commitRoom, identityId, publishSnapshot, sendMessage, updatePresence]);

  const bindConnection = useCallback((connection: DataConnection) => {
    connectionRef.current = connection;
    connection.on('open', () => {
      setConnected(true);
      setError('');
      if (!hostRef.current) sendMessage({ type: 'join', id: identityId, displayName: identity.displayName });
      else if (roomRef.current) sendMessage({ type: 'snapshot', snapshot: roomRef.current, senderId: identityId });
      publishPresence({});
    });
    connection.on('data', receiveMessage);
    connection.on('close', () => { if (connectionRef.current === connection) { connectionRef.current = null; setConnected(false); updatePresence(presenceRef.current.filter((seat) => seat.userId === identityId)); } });
    connection.on('error', () => { setConnected(false); setError('A ligação direta foi interrompida. Tenta sincronizar novamente.'); });
  }, [identity.displayName, identityId, publishPresence, receiveMessage, sendMessage, updatePresence]);

  const createRoom = useCallback(async (item: MediaItem, season?: number, episode?: number) => {
    closePeer(); setError('');
    const episodeInfo = season && episode ? { season, episode, title: item.seasons?.find((row) => row.seasonNumber === season)?.episodes.find((row) => row.episode === episode)?.title } : null;
    let peer: Peer | null = null;
    let roomCode = '';
    for (let attempt = 0; attempt < 4; attempt += 1) {
      roomCode = randomRoomCode();
      peer = new Peer(roomCode);
      peerRef.current = peer;
      try {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error('O serviço de sinalização demorou demasiado. Tenta novamente.')), 15000);
          peer!.once('open', () => { window.clearTimeout(timeout); resolve(); });
          peer!.once('error', (cause) => { window.clearTimeout(timeout); reject(cause); });
        });
        break;
      } catch (cause) {
        peer.destroy(); peerRef.current = null;
        if (attempt === 3 || (cause as { type?: string })?.type !== 'unavailable-id') throw cause;
      }
    }
    if (!peer) throw new Error('Não foi possível criar a ligação da sala.');
    hostRef.current = true;
    const now = Date.now();
    const initial: CinemaRoomSnapshot = {
      room: { id: crypto.randomUUID(), join_code: roomCode, capacity: 2, status: 'lobby', title: toCinemaTitle(item), episode: episodeInfo, created_at: new Date(now).toISOString(), expires_at: new Date(now + 2 * 60 * 60 * 1000).toISOString() },
      playback: makePlayback(now),
      members: [{ user_id: identityId, display_name: identity.displayName, avatar: null, ready: false, joined_at: new Date(now).toISOString() }],
    };
    commitRoom(initial);
    updatePresence([{ userId: identityId, displayName: identity.displayName, ready: false, mediaReady: false, buffering: false }]);
    peer.on('connection', (connection) => {
      if (!hostRef.current || connectionRef.current) { connection.close(); return; }
      bindConnection(connection);
    });
    peer.on('disconnected', () => { setConnected(false); setError('A ligação de sinalização foi interrompida.'); });
    peer.on('error', (cause) => setError(cause.message || 'Não foi possível manter a sala ligada.'));
    const roomUrl = new URL(window.location.href);
    roomUrl.searchParams.set('room', roomCode);
    window.history.replaceState({}, '', roomUrl.toString());
  }, [bindConnection, closePeer, commitRoom, identity.displayName, identityId, updatePresence]);

  const joinByCode = useCallback(async (code: string) => {
    const normalized = code.trim().toUpperCase();
    if (!/^[A-F0-9]{12}$/.test(normalized)) throw new Error('O código deve ter 12 caracteres.');
    closePeer(); setError('');
    const peer = new Peer(); peerRef.current = peer; hostRef.current = false;
    const waitOpen = new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Não foi possível ligar ao serviço de salas.')), 15000);
      peer.once('open', () => { window.clearTimeout(timeout); resolve(); });
      peer.once('error', (cause) => { window.clearTimeout(timeout); reject(cause); });
    });
    await waitOpen;
    const connection = peer.connect(normalized, { reliable: true, metadata: { id: identityId } });
    bindConnection(connection);
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Sala não encontrada. Confirma o código e verifica se o PC anfitrião continua ligado.')), 15000);
      connection.on('open', () => { connection.send({ type: 'join', id: identityId, displayName: identity.displayName } satisfies RoomMessage); });
      connection.on('data', (packet) => {
        if ((packet as RoomMessage)?.type === 'snapshot') { window.clearTimeout(timeout); resolve(); }
      });
      connection.on('error', () => { window.clearTimeout(timeout); reject(new Error('Não foi possível ligar à sala. Confirma o código e tenta novamente.')); });
      connection.on('close', () => { window.clearTimeout(timeout); reject(new Error('O PC anfitrião fechou a sala.')); });
    });
    const roomUrl = new URL(window.location.href);
    roomUrl.searchParams.set('room', normalized);
    window.history.replaceState({}, '', roomUrl.toString());
  }, [bindConnection, closePeer, identity.displayName, identityId]);

  const changeRoomTitle = useCallback(async (item: MediaItem, season?: number, episode?: number) => {
    const current = roomRef.current;
    if (!current || !hostRef.current || current.room.status !== 'lobby') throw new Error('Só o anfitrião pode alterar o título durante a espera.');
    const episodeInfo = season && episode ? { season, episode, title: item.seasons?.find((row) => row.seasonNumber === season)?.episodes.find((entry) => entry.episode === episode)?.title } : null;
    const next = { ...current, room: { ...current.room, title: toCinemaTitle(item), episode: episodeInfo }, members: current.members.map((member) => ({ ...member, ready: false })) };
    updatePresence(presenceRef.current.map((seat) => ({ ...seat, ready: false, mediaReady: false, buffering: false })));
    localReadyRef.current = false; mediaReadyRef.current = false; bufferingRef.current = false;
    publishSnapshot(next);
  }, [publishSnapshot, updatePresence]);

  const setReady = useCallback(async (ready: boolean) => {
    localReadyRef.current = ready; publishPresence({ ready });
    const current = roomRef.current;
    if (current) {
      const next = { ...current, members: current.members.map((member) => member.user_id === identityId ? { ...member, ready } : member) };
      commitRoom(next); if (hostRef.current) sendMessage({ type: 'snapshot', snapshot: next, senderId: identityId });
    }
  }, [commitRoom, identityId, publishPresence, sendMessage]);

  const beginCountdown = useCallback(async () => {
    const current = roomRef.current; if (!current) return;
    const now = Date.now();
    publishSnapshot({ ...current, room: { ...current.room, status: 'playing' }, playback: { ...current.playback, revision: current.playback.revision + 1, is_playing: true, position_ms: 0, anchor_server_ms: now + 3000, start_at: new Date(now + 3000).toISOString(), intermission_until: null, updated_at: new Date(now).toISOString(), server_now_ms: now } });
  }, [publishSnapshot]);

  const sendAction = useCallback(async (action: CinemaAction, positionMs?: number, season?: number, episode?: number) => {
    const current = roomRef.current; if (!current) return;
    const now = Date.now(); const position = Math.max(0, Math.round(positionMs ?? sharedPositionMs));
    const isPlaying = action === 'play' || action === 'resume' ? true : action === 'pause' || action === 'episode' ? false : current.playback.is_playing;
    const next = { ...current, room: { ...current.room, episode: season && episode ? { season, episode } : action === 'episode' ? null : current.room.episode }, playback: { ...current.playback, revision: current.playback.revision + 1, is_playing: isPlaying, position_ms: action === 'episode' ? 0 : position, anchor_server_ms: action === 'resume' ? now + 3000 : now, start_at: action === 'resume' ? new Date(now + 3000).toISOString() : null, intermission_until: null, updated_at: new Date(now).toISOString(), server_now_ms: now } };
    publishSnapshot(next);
  }, [publishSnapshot, sharedPositionMs]);

  const sendReaction = useCallback(async (emoji: string, positionMs: number) => {
    if (!EMOJIS.includes(emoji)) throw new Error('Reação não suportada.');
    const reaction: CinemaReaction = { id: crypto.randomUUID(), room_id: roomRef.current?.room.id || '', user_id: identityId, position_ms: Math.max(0, Math.round(positionMs)), emoji, created_at: new Date().toISOString() };
    setReactions((rows) => [...rows, reaction].slice(-300)); sendMessage({ type: 'reaction', reaction });
  }, [identityId, sendMessage]);

  const sendWhisper = useCallback(async (text: string) => {
    const cleanText = text.trim().slice(0, 120); if (!cleanText) return;
    const message = { id: crypto.randomUUID(), userId: identityId, displayName: identity.displayName, text: cleanText };
    setWhispers((rows) => [...rows, message].slice(-5)); sendMessage({ type: 'whisper', message });
  }, [identity.displayName, identityId, sendMessage]);

  const startIntermission = useCallback(async (seconds: number) => {
    const current = roomRef.current; if (!current) return;
    const now = Date.now(); const until = now + Math.max(30, Math.min(600, Math.round(seconds))) * 1000;
    publishSnapshot({ ...current, playback: { ...current.playback, revision: current.playback.revision + 1, is_playing: false, position_ms: sharedPositionMs, anchor_server_ms: now, start_at: null, intermission_until: new Date(until).toISOString(), updated_at: new Date(now).toISOString(), server_now_ms: now } });
  }, [publishSnapshot, sharedPositionMs]);
  const resumeFromIntermission = useCallback(async () => sendAction('resume', sharedPositionMs), [sendAction, sharedPositionMs]);

  const finishScreening = useCallback(async () => {
    const current = roomRef.current; if (!current) return;
    sendMessage({ type: 'end' });
    const completed: CinemaScreening = { id: crypto.randomUUID(), room_id: current.room.id, title_snapshot: current.room.title, episode_snapshot: current.room.episode, participants: current.members.map((member) => ({ display_name: member.display_name, avatar: null })), watched_at: new Date().toISOString(), reaction_moments: reactions.filter((reaction) => reaction.room_id === current.room.id).map(({ emoji, position_ms }) => ({ emoji, position_ms })) };
    const next = [completed, ...readScreenings()].slice(0, 20);
    localStorage.setItem(SCREENING_KEY, JSON.stringify(next)); setScreenings(next);
    closePeer(); commitRoom(null); updatePresence([]); setReactions([]); setWhispers([]);
    const roomUrl = new URL(window.location.href); roomUrl.searchParams.delete('room'); window.history.replaceState({}, '', roomUrl.toString());
  }, [closePeer, commitRoom, reactions, sendMessage, updatePresence]);

  const refresh = useCallback(async () => {
    const current = roomRef.current; const peer = peerRef.current;
    if (!current || !peer || connected) return;
    if (!hostRef.current) bindConnection(peer.connect(current.room.join_code, { reliable: true, metadata: { id: identityId } }));
    else setError('À espera que o outro dispositivo volte a ligar.');
  }, [bindConnection, connected, identityId]);
  const updateLocalPresence = useCallback((field: 'mediaReady' | 'buffering', value: boolean) => {
    if (field === 'mediaReady') mediaReadyRef.current = value; else bufferingRef.current = value;
    publishPresence({ [field]: value });
  }, [publishPresence]);
  const setLocalOffsetSeconds = useCallback((value: number) => {
    const clean = Math.max(-180, Math.min(180, Number.isFinite(value) ? value : 0)); setOffset(clean);
    if (roomRef.current) localStorage.setItem(`arc-cinema-offset:${roomRef.current.room.id}`, String(clean));
  }, []);
  const setDisplayName = useCallback((value: string) => { const clean = value.trim().slice(0, 32); setName(clean); localStorage.setItem(NAME_KEY, clean); }, []);

  useEffect(() => {
    const timedRoom = room?.room.status === 'playing' || Boolean(room?.playback.intermission_until);
    if (!timedRoom) return;
    const interval = window.setInterval(() => setClockNowMs(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [room?.room.status, room?.playback.intermission_until]);
  useEffect(() => {
    const onUnload = () => { peerRef.current?.destroy(); };
    window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('beforeunload', onUnload); peerRef.current?.destroy(); };
  }, []);
  useEffect(() => {
    if (!room) return;
    const saved = Number(localStorage.getItem(`arc-cinema-offset:${room.room.id}`) || 0);
    setOffset(Number.isFinite(saved) ? Math.max(-180, Math.min(180, saved)) : 0);
  }, [room?.room.id]);

  const setMediaReady = useCallback((ready: boolean) => updateLocalPresence('mediaReady', ready), [updateLocalPresence]);
  const setBuffering = useCallback((buffering: boolean) => updateLocalPresence('buffering', buffering), [updateLocalPresence]);
  const actions = useMemo(() => ({ setMediaReady, setBuffering }), [setMediaReady, setBuffering]);
  const value = useMemo<RoomContextValue>(() => ({
    room, presence, reactions, whispers, screenings, connected, error, serverNowMs, isHost: Boolean(room && room.members[0]?.user_id === identityId), localOffsetSeconds, sharedPositionMs, identity, hasCustomName: Boolean(displayName.trim()),
    setDisplayName, setLocalOffsetSeconds, createRoom, changeRoomTitle, joinByCode, setReady, beginCountdown, sendAction, sendReaction, sendWhisper,
    startIntermission, resumeFromIntermission, finishScreening, refresh,
    setMediaReady, setBuffering,
  }), [room, presence, reactions, whispers, screenings, connected, error, serverNowMs, localOffsetSeconds, sharedPositionMs, identity, displayName, setDisplayName, setLocalOffsetSeconds, createRoom, changeRoomTitle, joinByCode, setReady, beginCountdown, sendAction, sendReaction, sendWhisper, startIntermission, resumeFromIntermission, finishScreening, refresh, setMediaReady, setBuffering]);
  return <RoomActionsContext.Provider value={actions}><RoomContext.Provider value={value}>{children}</RoomContext.Provider></RoomActionsContext.Provider>;
};

export function useCinemaRoom() {
  const value = useContext(RoomContext);
  if (!value) throw new Error('useCinemaRoom must be used inside CinemaRoomProvider.');
  return value;
}

export function useCinemaRoomActions() {
  const value = useContext(RoomActionsContext);
  if (!value) throw new Error('useCinemaRoomActions must be used inside CinemaRoomProvider.');
  return value;
}
