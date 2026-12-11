import React from 'react';
import { Airplay, ArrowLeftRight, Captions, ChevronLeft, Clapperboard, ListVideo, Lock, Maximize, MoreHorizontal, Pause, PictureInPicture2, Play, Unlock, Volume2, VolumeX } from 'lucide-react';
import { Skip10Icon } from './Skip10Icon';
import type { NativeControlsProps } from './NativeControls';
import { t } from '../../../services/i18n';

// Mobile keeps the title, main transport, and timeline visible; less-used actions live in one options sheet.
export const MobileControls: React.FC<NativeControlsProps> = (props) => {
  const {
    title, episodeLabel, language, isPlaying, controlsVisible, locked, unlockVisible,
    canAirplay, canPiP, canFullscreen, isMuted, sourceCount, episodesAvailable, audioSubtitlesAvailable, cinemaEnabled = false,
    currentTime, duration, previewTime, isDragging, bufferedPercent,
    cinemaReactionPositions = [], nextEpisodeAvailable, skipIntroAvailable,
    onTogglePlay, onBack, onSeekBy, onSeekStart, onSeekPreview, onSeekCommit,
    onOpenPanel, onAirplay, onMute, onPiP, onFullscreen, onLock, onCinemaReaction, onCinemaWhisper,
    onLockedTap, onUnlock, onNextEpisode, onSkipIntro, formatTime,
  } = props;
  const shownTime = isDragging ? previewTime : currentTime;
  const progress = duration > 0 ? Math.min(100, (shownTime / duration) * 100) : 0;

  if (locked) return <div className="arc-mobile-player-lock" onClick={onLockedTap} onTouchStart={onLockedTap}>
    {unlockVisible && <button type="button" aria-label={t(language, 'Unlock player')} onClick={(event) => { event.stopPropagation(); onUnlock(); }}><Unlock aria-hidden="true" /></button>}
  </div>;

  return <div className={`arc-mobile-player-controls ${controlsVisible ? 'is-visible' : 'is-hidden'}`}>
    <header className="arc-mobile-player-top" aria-label={[title, episodeLabel].filter(Boolean).join(' · ')}>
      <button type="button" className="arc-mobile-player-back" onClick={onBack} aria-label={t(language, 'Back')}><ChevronLeft aria-hidden="true" /></button>
      <div className="arc-mobile-player-title"><strong>{title}</strong><span>{episodeLabel}</span></div>
      <nav className="arc-mobile-player-top-actions" aria-label={t(language, 'Player actions')}>
        {canAirplay && <button type="button" onClick={onAirplay} aria-label="AirPlay"><Airplay aria-hidden="true" /></button>}
        <button type="button" onClick={() => onOpenPanel('more')} aria-label={t(language, 'More player options')}><MoreHorizontal aria-hidden="true" /></button>
      </nav>
    </header>

    <div className="arc-mobile-player-center" aria-label={t(language, 'Playback controls')}>
      <button type="button" onClick={() => onSeekBy(-10)} aria-label={t(language, 'Rewind 10 seconds')}><Skip10Icon direction="back" /></button>
      <button type="button" className="arc-mobile-player-main-toggle" onClick={onTogglePlay} aria-label={t(language, isPlaying ? 'Pause' : 'Play')}>{isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</button>
      <button type="button" onClick={() => onSeekBy(10)} aria-label={t(language, 'Forward 10 seconds')}><Skip10Icon direction="forward" /></button>
    </div>

    <footer className="arc-mobile-player-bottom">
      <div className="arc-mobile-player-time-row">
        <span>{formatTime(shownTime)} <i>/</i> {formatTime(duration)}</span>
        {skipIntroAvailable && <button type="button" className="arc-mobile-next" onClick={onSkipIntro}>{t(language, 'Skip intro')}</button>}
        {nextEpisodeAvailable && <button type="button" className="arc-mobile-next" onClick={onNextEpisode}>{t(language, 'Next Episode')}</button>}
      </div>
      <div className={`arc-mobile-seek ${isDragging ? 'is-dragging' : ''}`}>
        <div className="arc-mobile-seek-track" aria-hidden="true"><i className="buffered" style={{ width: `${bufferedPercent}%` }} />{duration > 0 && cinemaReactionPositions.map((position, index) => <i className="arc-cinema-timeline-dot" key={`${position}:${index}`} style={{ left: `${Math.min(100, Math.max(0, (position / 1000 / duration) * 100))}%` }} />)}<i className="played" style={{ width: `${progress}%` }} /><i className="arc-mobile-seek-thumb" style={{ left: `${progress}%` }} /></div>
        <input aria-label={t(language, 'Seek timeline')} aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(shownTime)} aria-valuetext={`${formatTime(shownTime)} of ${formatTime(duration)}`} role="slider" type="range" min={0} max={duration || 0} step={0.1} value={shownTime} onPointerDown={onSeekStart} onChange={(event) => onSeekPreview(Number(event.target.value))} onPointerUp={onSeekCommit} onPointerCancel={onSeekCommit} onKeyDown={onSeekStart} onKeyUp={onSeekCommit} />
        {isDragging && <span className="arc-mobile-seek-bubble" style={{ left: `${progress}%` }}>{formatTime(previewTime)}</span>}
      </div>
      {cinemaEnabled && <section className="arc-mobile-cinema-tools" aria-label={t(language, 'Cinema Room')}>
        <div className="arc-mobile-cinema-label"><Clapperboard aria-hidden="true" /><span>{t(language, 'Cinema Room')}</span><i>{t(language, 'Synced')}</i></div>
        <div className="arc-mobile-cinema-reactions">
          {['❤️', '😂', '😮', '👏'].map((emoji) => <button type="button" key={emoji} onClick={() => onCinemaReaction?.(emoji)} aria-label={`${t(language, 'React')} ${emoji}`}>{emoji}</button>)}
          <button type="button" onClick={onCinemaWhisper} aria-label={t(language, 'Whisper')} className="arc-mobile-cinema-whisper">…</button>
        </div>
      </section>}
      <div className="arc-mobile-player-actions" role="group" aria-label={t(language, 'Player controls')}>
        <button type="button" onClick={onMute} aria-label={t(language, isMuted ? 'Unmute' : 'Mute')}>
          {isMuted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}<span>{t(language, isMuted ? 'Unmute' : 'Mute')}</span>
        </button>
        {episodesAvailable && <button type="button" onClick={() => onOpenPanel('episodes')} aria-label={t(language, 'Episodes')}>
          <ListVideo aria-hidden="true" /><span>{t(language, 'Episodes')}</span>
        </button>}
        {audioSubtitlesAvailable && <button type="button" onClick={() => onOpenPanel('audio-subtitles')} aria-label={t(language, 'Audio & Subtitles')}>
          <Captions aria-hidden="true" /><span>{t(language, 'Subtitles')}</span>
        </button>}
        {sourceCount > 0 && <button type="button" onClick={() => onOpenPanel('sources')} aria-label={t(language, 'Change source')}>
          <ArrowLeftRight aria-hidden="true" /><span>{t(language, 'Source')}</span>
        </button>}
        {canPiP && <button type="button" onClick={onPiP} aria-label={t(language, 'Picture in picture')}>
          <PictureInPicture2 aria-hidden="true" /><span>{t(language, 'Picture in picture')}</span>
        </button>}
        {canFullscreen && <button type="button" onClick={onFullscreen} aria-label={t(language, 'Fullscreen')}>
          <Maximize aria-hidden="true" /><span>{t(language, 'Fullscreen')}</span>
        </button>}
        <button type="button" onClick={onLock} aria-label={t(language, 'Lock player controls')}>
          <Lock aria-hidden="true" /><span>{t(language, 'Lock')}</span>
        </button>
      </div>
    </footer>
  </div>;
};

