export const CINEMA_CODE_LENGTH = 12;

export function normalizeCinemaCode(input: string): string {
  const value = input.trim();
  let code = value;
  if (/^https?:\/\//i.test(value)) {
    try { code = new URL(value).searchParams.get('room') ?? ''; }
    catch { return ''; }
  }
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

import type { MediaItem } from '../types';

export interface CinemaMember {
  user_id: string;
  display_name: string | null;
  avatar: string | null;
  ready: boolean;
  joined_at: string;
}

export interface CinemaPlayback {
  revision: number;
  is_playing: boolean;
  position_ms: number;
  anchor_server_ms: number;
  start_at: string | null;
  intermission_until: string | null;
  updated_at: string;
  server_now_ms: number;
}

export interface CinemaRoomSnapshot {
  room: {
    id: string;
    join_code: string;
    capacity: number;
    status: 'lobby' | 'playing' | 'finished';
    title: Partial<MediaItem> & Pick<MediaItem, 'id' | 'title' | 'type'>;
    episode: { season: number; episode: number; title?: string } | null;
    created_at: string;
    expires_at: string;
  };
  playback: CinemaPlayback;
  members: CinemaMember[];
}

export interface CinemaReaction {
  id: string;
  room_id: string;
  user_id: string;
  position_ms: number;
  emoji: string;
  created_at: string;
}

export interface CinemaScreening {
  id: string;
  room_id: string;
  title_snapshot: CinemaRoomSnapshot['room']['title'];
  episode_snapshot: CinemaRoomSnapshot['room']['episode'];
  participants: Array<{ display_name: string | null; avatar: string | null }>;
  watched_at: string;
  reaction_moments?: Array<{ emoji: string; position_ms: number }>;
}

export type CinemaAction = 'play' | 'pause' | 'seek' | 'episode' | 'intermission' | 'resume';

export function toCinemaTitle(item: MediaItem) {
  return {
    id: item.id,
    title: item.title,
    type: item.type,
    year: item.year,
    poster: item.poster,
    background: item.background,
    description: item.description,
  };
}

export function getSharedPositionMs(playback: CinemaPlayback, serverNowMs: number) {
  if (!playback.is_playing) return Math.max(0, playback.position_ms);
  return Math.max(0, playback.position_ms + Math.max(0, serverNowMs - playback.anchor_server_ms));
}
