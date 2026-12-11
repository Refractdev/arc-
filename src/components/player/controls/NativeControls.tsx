import React from 'react';
import {
  Airplay, ArrowLeftRight, Captions, ChevronLeft, CircleHelp, ListVideo, Maximize, MoreHorizontal, Pause, PictureInPicture2, Play, SkipForward,
  Unlock, Volume2, VolumeX,
} from 'lucide-react';
import { Skip10Icon } from './Skip10Icon';
import { t, type InterfaceLanguage } from '../../../services/i18n';

export type PlayerPanel = 'none' | 'audio-subtitles' | 'more' | 'quality' | 'episodes' | 'sources';

export interface NativeControlsProps {
  title: string;
  episodeLabel: string;
  language: InterfaceLanguage;
  isPlaying: boolean;
  controlsVisible: boolean;
  isIOS: boolean;
  isMuted: boolean;
  volume: number;
  locked: boolean;
  unlockVisible: boolean;
  fullscreen: boolean;
  canFullscreen: boolean;
  canAirplay: boolean;
  canPiP: boolean;
  networkLabel: string;
  qualityLabel: string;
  canChooseQuality: boolean;
  currentTime: number;
  duration: number;
  previewTime: number;
  isDragging: boolean;
  bufferedPercent: number;
  cinemaReactionPositions?: number[];
  cinemaEnabled?: boolean;
  onCinemaReaction?: (emoji: string) => void;
  onCinemaWhisper?: () => void;
  nextEpisodeAvailable: boolean;
  skipIntroAvailable: boolean;
  episodesAvailable: boolean;
  audioSubtitlesAvailable: boolean;
  sourceCount: number;
  onTogglePlay: () => void;
  onBack: () => void;
  onSeekBy: (seconds: number) => void;
  onSeekStart: () => void;
  onSeekPreview: (time: number) => void;
  onSeekCommit: () => void;
  onMute: () => void;
  onVolume: (value: number) => void;
  onOpenPanel: (panel: PlayerPanel) => void;
  onAirplay: () => void;
  onPiP: () => void;
  onFullscreen: () => void;
  onLock: () => void;
  onLockedTap: () => void;
  onUnlock: () => void;
  onNextEpisode: () => void;
  onSkipIntro: () => void;
  formatTime: (seconds: number) => string;
}

export const NativeControls: React.FC<NativeControlsProps> = (props) => {
  const {
    title, episodeLabel, language, isPlaying, controlsVisible, isIOS, isMuted, volume,
    locked, unlockVisible, canAirplay, canPiP, canFullscreen, audioSubtitlesAvailable, episodesAvailable, currentTime, duration,
    previewTime, isDragging, bufferedPercent, cinemaReactionPositions = [], nextEpisodeAvailable, skipIntroAvailable,
    sourceCount,
    onTogglePlay, onBack, onSeekBy, onSeekStart, onSeekPreview, onSeekCommit,
    onMute, onVolume, onOpenPanel, onAirplay, onLockedTap,
    onUnlock, onNextEpisode, onSkipIntro, formatTime,
  } = props;
  const progress = duration > 0 ? Math.min(100, ((isDragging ? previewTime : currentTime) / duration) * 100) : 0;
  const playButton = (
    <button type="button" className="arc-player-play-button" aria-label={t(language, isPlaying ? 'Pause' : 'Play')} onClick={onTogglePlay}>
      {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
    </button>
  );
  const rewindButton = (
    <button type="button" className="arc-player-icon-button arc-player-skip-button" aria-label={t(language, 'Rewind 10 seconds')} onClick={() => onSeekBy(-10)}>
      <Skip10Icon direction="back" />
    </button>
  );
  const forwardButton = (
    <button type="button" className="arc-player-icon-button arc-player-skip-button" aria-label={t(language, 'Forward 10 seconds')} onClick={() => onSeekBy(10)}>
      <Skip10Icon direction="forward" />
    </button>
  );
  const volumeControl = (
    <div className="arc-player-volume-control">
    <button type="button" aria-label={t(language, isMuted ? 'Unmute' : 'Mute')} className="arc-player-icon-button" onClick={onMute}>
        {isMuted || volume === 0 ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
      {!isIOS && <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={(event) => onVolume(Number(event.target.value))} />}
    </div>
  );
  const nextButton = nextEpisodeAvailable && (
    <button type="button" className="arc-player-pill" aria-label={t(language, 'Next Episode')} onClick={onNextEpisode}>
      <SkipForward aria-hidden="true" /> {t(language, 'Next Episode')}
    </button>
  );
  const skipIntroButton = skipIntroAvailable && (
    <button type="button" className="arc-player-pill" aria-label={t(language, 'Skip intro')} onClick={onSkipIntro}>
      <SkipForward aria-hidden="true" /> {t(language, 'Skip intro')}
    </button>
  );
  const moreButton = (
    <button type="button" className="arc-player-icon-button arc-player-more-button" aria-label={t(language, 'More player options')} onClick={() => onOpenPanel('more')}>
      <MoreHorizontal aria-hidden="true" /><span>{t(language, 'More')}</span>
    </button>
  );
  const desktopOptionsButton = (
    <button type="button" className="arc-player-icon-button arc-player-desktop-options-button" aria-label={t(language, 'More player options')} title={t(language, 'More player options')} onClick={() => onOpenPanel('more')}>
      <CircleHelp aria-hidden="true" />
    </button>
  );
  const sourceButton = sourceCount > 0 && (
    <button type="button" className="arc-player-pill arc-player-source-button" aria-label={t(language, 'Change source')} title={t(language, 'Change source')} onClick={() => onOpenPanel('sources')}>
      <ArrowLeftRight aria-hidden="true" /><span>{t(language, 'Source')}</span>
    </button>
  );
  const desktopUtilityActions = (
    <div className="arc-player-desktop-utilities" role="group" aria-label={t(language, 'Player controls')}>
      {canPiP && <button type="button" className="arc-player-icon-button" aria-label={t(language, 'Picture in picture')} title={t(language, 'Picture in picture')} onClick={props.onPiP}><PictureInPicture2 aria-hidden="true" /></button>}
      {episodesAvailable && <button type="button" className="arc-player-icon-button" aria-label={t(language, 'Episodes')} title={t(language, 'Episodes')} onClick={() => onOpenPanel('episodes')}><ListVideo aria-hidden="true" /></button>}
      {audioSubtitlesAvailable && <button type="button" className="arc-player-icon-button" aria-label={t(language, 'Audio & Subtitles')} title={t(language, 'Audio & Subtitles')} onClick={() => onOpenPanel('audio-subtitles')}><Captions aria-hidden="true" /></button>}
      {canFullscreen && <button type="button" className="arc-player-icon-button" aria-label={t(language, 'Fullscreen')} title={t(language, 'Fullscreen')} onClick={props.onFullscreen}><Maximize aria-hidden="true" /></button>}
      {canAirplay && <button type="button" className="arc-player-icon-button" aria-label="AirPlay" title="AirPlay" onClick={onAirplay}><Airplay aria-hidden="true" /></button>}
    </div>
  );
  const timeline = (
    <div className="arc-player-timeline">
      <div className={`arc-player-timeline-control ${isDragging ? 'is-dragging' : ''}`}>
        <div className="arc-player-timeline-track" aria-hidden="true">
          <span className="arc-player-timeline-buffered" style={{ width: `${bufferedPercent}%` }} />
          {duration > 0 && cinemaReactionPositions.map((position, index) => <span key={`${position}:${index}`} className="arc-cinema-timeline-dot" style={{ left: `${Math.min(100, Math.max(0, (position / 1000 / duration) * 100))}%` }} />)}
          <span className="arc-player-timeline-played" style={{ width: `${progress}%` }} />
          {duration > 0 && <span className="arc-player-timeline-thumb" style={{ left: `${progress}%` }} />}
        </div>
        <input
          aria-label={t(language, 'Seek timeline')}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(isDragging ? previewTime : currentTime)}
          aria-valuetext={`${formatTime(isDragging ? previewTime : currentTime)} of ${formatTime(duration)}`}
          role="slider"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={isDragging ? previewTime : currentTime}
          onPointerDown={onSeekStart}
          onChange={(event) => onSeekPreview(Number(event.target.value))}
          onPointerUp={onSeekCommit}
          onPointerCancel={onSeekCommit}
          onKeyDown={onSeekStart}
          onKeyUp={onSeekCommit}
          className="arc-player-timeline-input"
        />
        {isDragging && <span className="arc-player-time-bubble" style={{ left: `${progress}%` }}>{formatTime(previewTime)}</span>}
      </div>
      <div className="arc-player-time-row">
        <span>{formatTime(currentTime)}</span>
        <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
      </div>
    </div>
  );

  if (locked) {
    return (
      <div className="arc-player-lock-layer" onClick={onLockedTap} onTouchStart={onLockedTap}>
        {unlockVisible && <button type="button" aria-label={t(language, 'Unlock player')} className="arc-player-unlock-pill" onClick={(event) => { event.stopPropagation(); onUnlock(); }}><Unlock aria-hidden="true" /> {t(language, 'Unlock player')}</button>}
      </div>
    );
  }

  return (
    <div className={`arc-player-controls ${controlsVisible ? 'is-visible' : 'is-hidden'}`}>
      <div className="arc-player-topbar">
      <div className="arc-player-topbar-title">
          <button type="button" aria-label={t(language, 'Back')} className="arc-player-mobile-back" onClick={onBack}><ChevronLeft aria-hidden="true" /></button>
          <div className="arc-player-title-copy"><strong>{title}</strong><span>{episodeLabel}</span></div>
        </div>
      <div className="arc-player-topbar-actions">
        {canAirplay && <button type="button" aria-label="AirPlay" className="arc-player-icon-button" onClick={onAirplay}><Airplay aria-hidden="true" /></button>}
        {moreButton}
      </div>
      </div>

      <div className="arc-player-center-controls">
        {rewindButton}{playButton}{forwardButton}
      </div>

      <div className="arc-player-mobile-bottom">
        {timeline}
        <div className="arc-player-mobile-actions">
          {volumeControl}
          {skipIntroButton}
          {nextButton}
        </div>
      </div>

      <div className="arc-player-desktop-bar">
        {timeline}
        <div className="arc-player-desktop-row">
          <div className="arc-player-desktop-transport">
            {playButton}{rewindButton}{forwardButton}{volumeControl}
            <div className="arc-player-desktop-title"><strong>{title}</strong><span>{episodeLabel}</span></div>
          </div>
          <div className="arc-player-desktop-actions">
            {desktopOptionsButton}{skipIntroButton}{nextButton}{desktopUtilityActions}{sourceButton}
          </div>
        </div>
      </div>
      {unlockVisible && <button type="button" aria-label="Unlock player controls" className="arc-player-unlock-pill" onClick={onUnlock}><Unlock aria-hidden="true" /> {t(language, 'Unlock player')}</button>}
    </div>
  );
};

