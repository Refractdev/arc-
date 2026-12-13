import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clapperboard, Copy, DoorOpen, Film, Link2, MessageCircle, Popcorn, RefreshCw, Search, Send, Share2, Ticket, Users } from 'lucide-react';
import type { MediaItem } from '../types';
import { t, type InterfaceLanguage } from '../services/i18n';
import { MediaImage } from './MediaImage';
import { AccentButton, SecondaryPill } from './ArcControls';
import { useCinemaRoom } from './CinemaRoomProvider';
import type { CinemaRoomSnapshot } from '../services/cinemaRoom';

interface CinemaRoomScreenProps {
  language: InterfaceLanguage;
  items: MediaItem[];
  onPreparePlayer: (item: MediaItem, season?: number, episode?: number) => void;
  onClosePlayer: () => void;
}

const EN = {
  title: 'Cinema', subtitle: 'One room. The same story.',
  choose: 'Choose a film', searchTitles: 'Search your catalog', noTitleMatches: 'No titles match this search.', create: 'Create room', join: 'Join with a code',
  code: 'Room code', open: 'Join', empty: 'The film for this session', roomNotice: 'The host must keep this tab open while you watch together.',
  invite: 'Your ticket', share: 'Share invite', copy: 'Copy link', copied: 'Copied',
  lobby: 'The room is ready when both seats are ready.', seats: 'Seats', ready: 'Ready & prepare', notReady: 'Waiting',
  preparing: 'Preparing your source…', start: 'Both seats are ready. Starting together.', online: 'online', offline: 'offline',
  watch: 'Watch together', error: 'Something went wrong. Try again.', reconnect: 'Resync',
  reactions: 'React', whisper: 'Whisper', send: 'Send', whisperPlaceholder: 'A short whisper…',
  intermission: 'Intermission', popcorn: 'Take a 3 min break', resume: 'Resume together',
  syncOptions: 'Sync adjustment',
  offset: 'Local source offset', seconds: 'seconds', past: 'Past Screenings', noPast: 'Your ticket stubs will appear here after a screening.',
  finish: 'Save ticket stub', leave: 'Close player', titleUnavailable: 'This title is not in this device’s catalog yet.',
  preparingPlayer: 'Open the player and keep this room ready on both devices.', connectionLost: 'Room sync paused. Your playback stays local until it reconnects.',
  changeTitle: 'Change title', titleChanged: 'Title updated. Both seats need to prepare the new selection.', readyToPlay: 'Ready to play', buffering: 'Buffering',
};
const PT: typeof EN = {
  title: 'Sala', subtitle: 'Uma sala. A mesma história.',
  choose: 'Escolher filme', searchTitles: 'Pesquisar no catálogo', noTitleMatches: 'Não há títulos com esta pesquisa.', create: 'Criar sala', join: 'Entrar com código',
  code: 'Código da sala', open: 'Entrar', empty: 'O filme desta sessão', roomNotice: 'O anfitrião tem de manter este separador aberto durante a sessão.',
  invite: 'O teu bilhete', share: 'Partilhar convite', copy: 'Copiar ligação', copied: 'Copiado',
  lobby: 'A sala começa quando os dois lugares estiverem prontos.', seats: 'Lugares', ready: 'Pronto e preparar', notReady: 'À espera',
  preparing: 'A preparar a tua fonte…', start: 'Os dois lugares estão prontos. A começar em conjunto.', online: 'ligado', offline: 'desligado',
  watch: 'Ver em conjunto', error: 'Ocorreu um erro. Tenta novamente.', reconnect: 'Sincronizar',
  reactions: 'Reagir', whisper: 'Sussurro', send: 'Enviar', whisperPlaceholder: 'Uma mensagem curta…',
  intermission: 'Intervalo', popcorn: 'Fazer pausa de 3 min', resume: 'Retomar em conjunto',
  syncOptions: 'Ajuste da sincronização',
  offset: 'Ajuste local da fonte', seconds: 'segundos', past: 'Sessões anteriores', noPast: 'Os bilhetes aparecem aqui depois de uma sessão.',
  finish: 'Guardar bilhete', leave: 'Fechar leitor', titleUnavailable: 'Este título ainda não está no catálogo deste dispositivo.',
  preparingPlayer: 'Abre o leitor e mantém esta sala pronta nos dois dispositivos.', connectionLost: 'A sincronização pausou. A reprodução fica local até voltar a ligar.',
  changeTitle: 'Alterar título', titleChanged: 'Título atualizado. Os dois lugares têm de preparar a nova escolha.', readyToPlay: 'Pronto para reproduzir', buffering: 'A carregar',
};

function normalizeRoomCode(value: string) {
  return value.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 12);
}
function formatRoomCode(value: string) {
  const raw = normalizeRoomCode(value);
  return raw.replace(/(.{4})(?=.)/g, '$1-');
}

function makeMediaItem(snapshot: CinemaRoomSnapshot['room']['title']): MediaItem {
  return {
    id: snapshot.id,
    title: snapshot.title,
    type: snapshot.type,
    year: snapshot.year || 0,
    poster: snapshot.poster || '',
    background: snapshot.background || '',
    description: snapshot.description || '',
    genres: [],
  };
}

export const CinemaRoomScreen: React.FC<CinemaRoomScreenProps> = ({ language, items, onPreparePlayer, onClosePlayer }) => {
  const copy = language === 'pt' ? PT : EN;
  const cinema = useCinemaRoom();
  const [selectedId, setSelectedId] = useState('');
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const deepLinkCode = useRef(new URLSearchParams(window.location.search).get('room') || '');
  const [code, setCode] = useState(() => normalizeRoomCode(deepLinkCode.current));
  const [titleQuery, setTitleQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const [whisperText, setWhisperText] = useState('');
  const joinedFromLink = useRef(false);
  const countdownAttemptedRoom = useRef('');
  const selected = useMemo(() => items.find((item) => item.id === selectedId) || null, [items, selectedId]);
  const filteredItems = useMemo(() => items.filter((item) => item.title.toLowerCase().includes(titleQuery.trim().toLowerCase())).slice(0, 12), [items, titleQuery]);
  const availableEpisodes = selected?.seasons?.find((season) => season.seasonNumber === selectedSeason)?.episodes || [];
  const currentItem = cinema.room ? (items.find((item) => item.id === cinema.room?.room.title.id) || makeMediaItem(cinema.room.room.title)) : null;
  const inviteUrl = cinema.room ? (() => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', cinema.room.room.join_code);
    return url.toString();
  })() : '';
  const ownSeat = cinema.presence.find((seat) => seat.userId === cinema.identity.id);
  const formatName = (name: string | null | undefined) => {
    const value = name || '';
    const automatic = value.match(/^Viewer\s+([A-Z0-9]{4})$/i);
    return language === 'pt' && automatic ? `Pessoa ${automatic[1]}` : value || (language === 'pt' ? 'Pessoa' : 'Viewer');
  };
  const allReady = Boolean(cinema.room && cinema.room.members.length >= cinema.room.room.capacity && cinema.room.members.every((member) => member.ready));
  const allPlayable = Boolean(allReady && cinema.presence.length >= cinema.room!.room.capacity && cinema.presence.every((seat) => seat.mediaReady));

  useEffect(() => {
    if (!selected?.seasons?.length) return;
    const season = selected.seasons[0];
    setSelectedSeason(season.seasonNumber);
    setSelectedEpisode(season.episodes[0]?.episode || 1);
  }, [selected?.id]);

  useEffect(() => {
    const ticketCode = deepLinkCode.current;
    if (!ticketCode || joinedFromLink.current || (cinema.room && cinema.room.room.join_code === ticketCode.toUpperCase())) return;
    joinedFromLink.current = true;
    setBusy(true);
    void cinema.joinByCode(normalizeRoomCode(ticketCode)).catch((error) => setLocalError(error instanceof Error ? error.message : copy.error)).finally(() => setBusy(false));
  }, [cinema.room, cinema.joinByCode, copy.error]);

  useEffect(() => {
    if (!cinema.room || cinema.room.room.status !== 'lobby' || !allPlayable) {
      countdownAttemptedRoom.current = '';
      return;
    }
    if (busy || countdownAttemptedRoom.current === cinema.room.room.id) return;
    countdownAttemptedRoom.current = cinema.room.room.id;
    setBusy(true);
    void cinema.beginCountdown().catch((error) => setLocalError(error instanceof Error ? error.message : copy.error)).finally(() => setBusy(false));
  }, [cinema.room?.room.id, cinema.room?.room.status, cinema.room?.playback.revision, allPlayable, busy, cinema.beginCountdown, copy.error]);

  useEffect(() => {
    if (cinema.whispers.length === 0) return;
    const last = cinema.whispers[cinema.whispers.length - 1];
    const timer = window.setTimeout(() => {
      // The provider keeps only the latest few lines; the screen's faint caption disappears on its own.
      void last.id;
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [cinema.whispers]);

  const guarded = async (action: () => Promise<void>) => {
    setBusy(true); setLocalError('');
    try { await action(); } catch (error) { setLocalError(error instanceof Error ? error.message : copy.error); }
    finally { setBusy(false); }
  };
  const create = () => selected && guarded(() => cinema.createRoom(selected, selected.type === 'movie' ? undefined : selectedSeason, selected.type === 'movie' ? undefined : selectedEpisode));
  const changeRoomTitle = (itemId: string, seasonOverride?: number, episodeOverride?: number) => {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) return;
    const season = item.seasons?.[0];
    void guarded(async () => {
      await cinema.changeRoomTitle(item, seasonOverride ?? season?.seasonNumber, episodeOverride ?? season?.episodes[0]?.episode);
      setShareStatus(copy.titleChanged);
    });
  };
  const join = () => guarded(() => cinema.joinByCode(code));
  const selectedYearOrType = selected ? (selected.year || (selected.type === 'movie' ? (language === 'pt' ? 'Filme' : 'Film') : (language === 'pt' ? 'Série' : 'Series'))) : '';
  const share = async () => {
    if (!inviteUrl || !cinema.room) return;
    try {
      if (navigator.share) await navigator.share({ title: `${copy.title}: ${cinema.room.room.title.title}`, text: `${copy.invite} ${cinema.room.room.join_code}`, url: inviteUrl });
      else { await navigator.clipboard.writeText(inviteUrl); setShareStatus(copy.copied); }
    } catch { /* User dismissed the system share sheet. */ }
  };
  const prepare = async () => {
    if (!currentItem || !cinema.room) return;
    try { await cinema.setReady(true); onPreparePlayer(currentItem, cinema.room.room.episode?.season, cinema.room.room.episode?.episode); }
    catch (error) { setLocalError(error instanceof Error ? error.message : copy.error); }
  };
  const stopPreparing = () => { cinema.setMediaReady(false); onClosePlayer(); };
  const react = (emoji: string) => void guarded(() => cinema.sendReaction(emoji, cinema.sharedPositionMs));
  const sendWhisper = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = whisperText.trim();
    if (!text) return;
    await guarded(async () => { await cinema.sendWhisper(text); setWhisperText(''); });
  };
  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(inviteUrl);
      else {
        const field = document.createElement('textarea'); field.value = inviteUrl; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.appendChild(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error(copy.error);
      }
      setShareStatus(copy.copied);
    } catch { setLocalError(copy.error); }
  };

  return (
    <div className={`arc-cinema-screen arc-screen${!cinema.room && selected ? ' has-cinema-submit' : ''}`}>
      <header className="arc-cinema-heading">
        <div className="arc-cinema-heading-icon"><Clapperboard size={21} /></div>
        <div><span className="arc-cinema-heading-kicker">{language === 'pt' ? 'SESSÃO PARTILHADA' : 'SHARED SCREENING'}</span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div>
      </header>
      {!cinema.room ? (
        <div className="arc-cinema-start-grid">
          <section className="arc-cinema-card arc-cinema-intro-card">
            <div className="arc-cinema-create-heading">
              <div className="arc-cinema-empty-mark"><Ticket size={22} /></div>
              <div>
                <h2>{copy.subtitle}</h2>
                <p className="arc-cinema-room-notice">{copy.roomNotice}</p>
              </div>
            </div>
          </section>
          <section className="arc-cinema-card arc-cinema-create-card">
            <div className="arc-cinema-section-title"><Film size={19} /><h2>{copy.empty}</h2></div>
            <label htmlFor="arc-cinema-display-name">{language === 'pt' ? 'O teu nome nesta sala' : 'Your name in this room'}</label>
            <input id="arc-cinema-display-name" value={cinema.hasCustomName ? cinema.identity.displayName : ''} maxLength={32} onChange={(event) => cinema.setDisplayName(event.target.value)} placeholder={language === 'pt' ? 'Nome (opcional)' : 'Name (optional)'} />
            <label className="arc-cinema-picker-label">{copy.choose}</label>
            <label className="arc-cinema-picker-search"><Search size={16} aria-hidden="true" /><input type="search" value={titleQuery} onChange={(event) => setTitleQuery(event.target.value)} placeholder={copy.searchTitles} aria-label={copy.searchTitles} /></label>
            <div className="arc-cinema-title-picker" role="listbox" aria-label={copy.choose}>
              {filteredItems.map((item) => <button type="button" role="option" aria-selected={selectedId === item.id} key={`${item.id}:${item.type}`} className={selectedId === item.id ? 'is-selected' : ''} onClick={() => setSelectedId(item.id)}>
                <span className="arc-cinema-picker-art"><MediaImage src={item.poster} fallbackSrc={item.background} mediaId={item.id} mediaType={item.type} alt="" fallbackTitle={item.title} className="w-full h-full object-cover" /></span>
                <span className="arc-cinema-picker-name"><strong>{item.title}</strong><small>{item.year || (item.type === 'movie' ? (language === 'pt' ? 'Filme' : 'Film') : (language === 'pt' ? 'Série' : 'Series'))}</small></span>
                {selectedId === item.id && <Check size={17} />}
              </button>)}
              {filteredItems.length === 0 && <p className="arc-cinema-muted arc-cinema-picker-empty">{copy.noTitleMatches}</p>}
            </div>
            {selected && <p className="arc-cinema-muted mb-3">{selected.title} · {selectedYearOrType}</p>}
            {selected?.seasons?.length ? <div className="arc-cinema-episode-selects">
              <label>{language === 'pt' ? 'Temporada' : 'Season'}<select value={selectedSeason} onChange={(event) => { const next = Number(event.target.value); setSelectedSeason(next); setSelectedEpisode(selected.seasons?.find((season) => season.seasonNumber === next)?.episodes[0]?.episode || 1); }}>{selected.seasons.map((season) => <option key={season.seasonNumber} value={season.seasonNumber}>{language === 'pt' ? 'Temporada' : 'Season'} {season.seasonNumber}</option>)}</select></label>
              <label>{language === 'pt' ? 'Episódio' : 'Episode'}<select value={selectedEpisode} onChange={(event) => setSelectedEpisode(Number(event.target.value))}>{availableEpisodes.map((episode) => <option key={episode.episode} value={episode.episode}>E{episode.episode} · {episode.title}</option>)}</select></label>
            </div> : null}
            <SecondaryPill type="button" onClick={create} disabled={!selected || busy} className="arc-cinema-inline-create"><Ticket size={18} />{copy.create}</SecondaryPill>
          </section>
          <section className="arc-cinema-card arc-cinema-join-card">
            <div className="arc-cinema-section-title"><Link2 size={19} /><h2>{copy.join}</h2></div>
            <div className="arc-cinema-join-row"><input value={formatRoomCode(code)} maxLength={14} autoCapitalize="characters" autoCorrect="off" spellCheck={false} inputMode="text" onChange={(event) => setCode(normalizeRoomCode(event.target.value))} placeholder="XXXX-XXXX-XXXX" aria-label={copy.code} /><AccentButton type="button" onClick={join} disabled={code.length !== 12 || busy} className="arc-cinema-join-submit">{copy.open}</AccentButton></div>
          </section>
        </div>
      ) : (
        <>
          <section className="arc-cinema-card arc-cinema-ticket">
            <div className="arc-cinema-ticket-head"><span className="arc-cinema-eyebrow"><Ticket size={16} />{copy.invite}</span><span className={`arc-cinema-connection${cinema.connected ? ' is-connected' : ''}`}><i />{cinema.connected ? copy.online : copy.offline}</span></div>
            <div className="arc-cinema-ticket-main">
              <div className="arc-cinema-ticket-art">{cinema.room.room.title.poster ? <MediaImage src={cinema.room.room.title.poster} fallbackSrc={cinema.room.room.title.background} mediaId={cinema.room.room.title.id} mediaType={cinema.room.room.title.type} alt="" fallbackTitle={cinema.room.room.title.title} className="w-full h-full object-cover" /> : <Film size={22} />}</div>
              <div className="arc-cinema-ticket-title"><h2>{cinema.room.room.title.title}</h2><p>{cinema.room.room.episode ? `S${cinema.room.room.episode.season} · E${cinema.room.room.episode.episode}${cinema.room.room.episode.title ? ` · ${cinema.room.room.episode.title}` : ''}` : cinema.room.room.title.year || ''}</p></div>
              <div className="arc-cinema-code">{cinema.room.room.join_code}</div>
            </div>
            <div className="arc-cinema-ticket-actions"><button type="button" onClick={() => void share()}><Share2 size={16} />{copy.share}</button><button type="button" onClick={() => void copyLink()}><Copy size={15} />{shareStatus || copy.copy}</button></div>
          </section>

          {cinema.room.room.status === 'lobby' && <section className="arc-cinema-card arc-cinema-lobby">
            <div className="arc-cinema-section-title"><Users size={17} /><h2>{copy.seats}</h2></div>
            <p className="arc-cinema-muted">{copy.lobby}</p>
            {cinema.isHost && <div className="arc-cinema-change-title"><label>{copy.changeTitle}<select value={cinema.room.room.title.id} onChange={(event) => changeRoomTitle(event.target.value)} disabled={busy}>{items.map((item) => <option key={`${item.id}:${item.type}`} value={item.id}>{item.title}</option>)}</select></label>
              {currentItem?.seasons?.length ? <><label>{language === 'pt' ? 'Temporada' : 'Season'}<select value={cinema.room.room.episode?.season || currentItem.seasons[0].seasonNumber} onChange={(event) => { const seasonNumber = Number(event.target.value); const firstEpisode = currentItem.seasons?.find((season) => season.seasonNumber === seasonNumber)?.episodes[0]?.episode || 1; changeRoomTitle(currentItem.id, seasonNumber, firstEpisode); }} disabled={busy}>{currentItem.seasons.map((season) => <option key={season.seasonNumber} value={season.seasonNumber}>{season.seasonNumber}</option>)}</select></label><label>{language === 'pt' ? 'Episódio' : 'Episode'}<select value={cinema.room.room.episode?.episode || 1} onChange={(event) => changeRoomTitle(currentItem.id, cinema.room?.room.episode?.season || currentItem.seasons?.[0]?.seasonNumber, Number(event.target.value))} disabled={busy}>{(currentItem.seasons.find((season) => season.seasonNumber === (cinema.room?.room.episode?.season || currentItem.seasons?.[0]?.seasonNumber))?.episodes || []).map((episode) => <option key={episode.episode} value={episode.episode}>E{episode.episode} · {episode.title}</option>)}</select></label></> : null}
            </div>}
            <div className="arc-cinema-seats">
              {Array.from({ length: Math.min(2, cinema.room.room.capacity) }, (_, index) => {
                const member = cinema.room!.members[index];
                const seat = member ? cinema.presence.find((entry) => entry.userId === member.user_id) : undefined;
                const mine = member?.user_id === cinema.identity.id;
                return <div className="arc-cinema-seat" key={member?.user_id || `empty-${index}`}>
                  <div className={`arc-cinema-avatar${member ? ' is-filled' : ''}`}>{member ? formatName(member.display_name).slice(0, 1).toUpperCase() : <Users size={18} />}</div>
                  <div className="arc-cinema-seat-label"><strong>{member ? formatName(member.display_name) : (language === 'pt' ? 'Lugar livre' : 'Open seat')}{mine ? (language === 'pt' ? ' (tu)' : ' (you)') : ''}</strong><span>{member ? (member.ready ? copy.ready : copy.notReady) : copy.offline}{seat?.mediaReady ? ` · ${copy.readyToPlay}` : ''}{seat?.buffering ? ` · ${copy.buffering}` : ''}</span></div>
                  {member?.ready && <Check size={17} className="arc-cinema-seat-check" />}
                </div>;
              })}
            </div>
            {ownSeat?.mediaReady ? <p className="arc-cinema-preparing"><span className="arc-cinema-pulse" />{copy.preparing}</p> : <AccentButton className="arc-cinema-primary" type="button" onClick={() => void prepare()} disabled={busy || !currentItem}><Clapperboard size={17} />{copy.ready}</AccentButton>}
            {!currentItem && <p className="arc-cinema-muted">{copy.titleUnavailable}</p>}
            <p className="arc-cinema-caption">{copy.preparingPlayer}</p>
            {ownSeat?.mediaReady && <button className="arc-cinema-text-button" type="button" onClick={stopPreparing}>{copy.leave}</button>}
          </section>}

          {cinema.room.room.status === 'playing' && <>
            <section className="arc-cinema-card arc-cinema-lobby">
              <div className="arc-cinema-section-title"><Clapperboard size={17} /><h2>{copy.title}</h2></div>
              <p className="arc-cinema-muted">{copy.preparingPlayer}</p>
              <AccentButton className="arc-cinema-primary" type="button" onClick={() => void prepare()} disabled={busy || !currentItem}><Clapperboard size={17} />{language === 'pt' ? 'Abrir leitor' : 'Open player'}</AccentButton>
            </section>
            <section className="arc-cinema-card arc-cinema-controls-card">
              <div className="arc-cinema-section-title"><MessageCircle size={17} /><h2>{copy.reactions}</h2></div>
              <div className="arc-cinema-reactions">{['❤️', '😂', '😮', '😭', '👏', '🔥'].map((emoji) => <button key={emoji} type="button" onClick={() => react(emoji)} aria-label={`${copy.reactions} ${emoji}`}>{emoji}</button>)}</div>
              <form className="arc-cinema-whisper" onSubmit={(event) => void sendWhisper(event)}><MessageCircle size={16} /><input value={whisperText} maxLength={120} onChange={(event) => setWhisperText(event.target.value)} placeholder={copy.whisperPlaceholder} /><button type="submit" aria-label={copy.send} disabled={!whisperText.trim()}><Send size={16} /></button></form>
              <div className="arc-cinema-control-row"><label><Popcorn size={16} />{copy.intermission}</label><button type="button" onClick={() => void guarded(() => cinema.startIntermission(180))}>{copy.popcorn}</button></div>
              {cinema.room.playback.intermission_until && <AccentButton className="arc-cinema-primary" type="button" onClick={() => void guarded(cinema.resumeFromIntermission)} disabled={Date.parse(cinema.room.playback.intermission_until) > cinema.serverNowMs}>{copy.resume}</AccentButton>}
              <details className="arc-cinema-sync-options"><summary>{copy.syncOptions}</summary><label className="arc-cinema-offset"><span>{copy.offset}</span><input type="range" min={-30} max={30} step={1} value={cinema.localOffsetSeconds} onChange={(event) => cinema.setLocalOffsetSeconds(Number(event.target.value))} /><output>{cinema.localOffsetSeconds} {copy.seconds}</output></label></details>
            </section>
            <section className="arc-cinema-card arc-cinema-lobby">
              <div className="arc-cinema-section-title"><Ticket size={17} /><h2>{language === 'pt' ? 'Momentos' : 'Moments'}</h2></div>
              {cinema.reactions.length === 0 ? <p className="arc-cinema-muted">{language === 'pt' ? 'As reações ficam guardadas com o momento.' : 'Reactions are saved with their moment.'}</p> : <div className="arc-cinema-moment-list">{cinema.reactions.slice(-8).reverse().map((reaction) => <span key={reaction.id}>{reaction.emoji}<small>{formatClock(reaction.position_ms)}</small></span>)}</div>}
              <button className="arc-cinema-text-button" type="button" onClick={() => void guarded(cinema.finishScreening)}><DoorOpen size={15} />{copy.finish}</button>
            </section>
          </>}
          {cinema.error && !localError && <div className="arc-cinema-sync-note"><span>{cinema.error || copy.connectionLost}</span><button type="button" onClick={() => void guarded(cinema.refresh)}><RefreshCw size={14} />{copy.reconnect}</button></div>}
        </>
      )}
      {localError && <p className="arc-cinema-error" role="alert">{localError}</p>}
      <PastScreenings screenings={cinema.screenings} language={language} copy={copy} />
    </div>
  );
};

function formatClock(ms: number) { const seconds = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }

const PastScreenings: React.FC<{ screenings: ReturnType<typeof useCinemaRoom>['screenings']; language: InterfaceLanguage; copy: typeof EN }> = ({ screenings, language, copy }) => {
  if (screenings.length === 0) return null;
  return <section className="arc-cinema-past">
    <div className="arc-cinema-section-title"><Ticket size={17} /><h2>{copy.past}</h2></div>
    <div className="arc-cinema-past-list">{screenings.map((screening) => (
      <article className="arc-cinema-past-item" key={screening.id}>
        <div className="arc-cinema-past-poster" style={screening.title_snapshot.poster ? { backgroundImage: `url("${screening.title_snapshot.poster}")` } : undefined} />
        <div><strong>{screening.title_snapshot.title}</strong><span>{new Date(screening.watched_at).toLocaleDateString(language === 'pt' ? 'pt-PT' : 'en-US')} · {screening.participants.map((person) => person.display_name).filter(Boolean).join(' + ')}</span>{screening.reaction_moments?.length ? <small>{screening.reaction_moments.slice(0, 4).map((moment) => `${moment.emoji} ${formatClock(moment.position_ms)}`).join('  ')}</small> : null}</div>
      </article>
    ))}</div>
  </section>
};
