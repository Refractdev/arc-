import { useReducer } from 'react';

export type PlayerPhase =
  | 'idle'
  | 'resolving'
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'
  | 'error';

type StablePhase = Exclude<PlayerPhase, 'buffering'>;

interface PlayerState {
  phase: PlayerPhase;
  phaseBeforeBuffering: StablePhase | null;
  error: string | null;
}

type PlayerAction =
  | { type: 'RESOLVE_STARTED' }
  | { type: 'RESOLVE_COMPLETED'; hasSource: boolean }
  | { type: 'SOURCE_STARTED' }
  | { type: 'CAN_PLAY' }
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'WAIT' }
  | { type: 'END' }
  | { type: 'FAIL'; message: string };

const initialState: PlayerState = {
  phase: 'resolving',
  phaseBeforeBuffering: null,
  error: null,
};

function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'RESOLVE_STARTED':
      return { phase: 'resolving', phaseBeforeBuffering: null, error: null };
    case 'RESOLVE_COMPLETED':
      return {
        phase: action.hasSource ? 'loading' : 'idle',
        phaseBeforeBuffering: null,
        error: null,
      };
    case 'SOURCE_STARTED':
      return { phase: 'loading', phaseBeforeBuffering: null, error: null };
    case 'CAN_PLAY':
      if (state.phase === 'buffering') {
        const phase = state.phaseBeforeBuffering;
        return {
          phase: phase === 'playing' ? 'playing' : 'ready',
          phaseBeforeBuffering: null,
          error: null,
        };
      }
      if (state.phase === 'loading' || state.phase === 'resolving') {
        return { phase: 'ready', phaseBeforeBuffering: null, error: null };
      }
      return state;
    case 'PLAY':
      return { phase: 'playing', phaseBeforeBuffering: null, error: null };
    case 'PAUSE':
      if (state.phase === 'ended') return state;
      return { phase: 'paused', phaseBeforeBuffering: null, error: null };
    case 'WAIT': {
      if (state.phase === 'resolving' || state.phase === 'loading') return state;
      const previous = state.phase === 'buffering'
        ? state.phaseBeforeBuffering
        : state.phase;
      return {
        phase: 'buffering',
        phaseBeforeBuffering: previous,
        error: null,
      };
    }
    case 'END':
      return { phase: 'ended', phaseBeforeBuffering: null, error: null };
    case 'FAIL':
      return { phase: 'error', phaseBeforeBuffering: null, error: action.message };
    default:
      return state;
  }
}

export function usePlayerState() {
  const [state, dispatch] = useReducer(playerReducer, initialState);
  const isPlaying = state.phase === 'playing' ||
    (state.phase === 'buffering' && state.phaseBeforeBuffering === 'playing');
  const resolving = state.phase === 'resolving';
  const buffering = state.phase === 'buffering';

  return { state, dispatch, isPlaying, resolving, buffering };
}
