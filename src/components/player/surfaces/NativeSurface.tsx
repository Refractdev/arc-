import React from 'react';
import type { SubtitleTrack } from '../../../types';

interface NativeSurfaceProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  fitMode: 'contain' | 'cover';
  subSize: string;
  subStyle: string;
  subtitleColor: string;
  selectedSubtitle?: SubtitleTrack;
  renderedSubtitleUrl: string;
  subtitleTrackRef: React.RefObject<HTMLTrackElement | null>;
  onTimeUpdate: React.ReactEventHandler<HTMLVideoElement>;
  onLoadedMetadata: React.ReactEventHandler<HTMLVideoElement>;
  onCanPlay: React.ReactEventHandler<HTMLVideoElement>;
  onWaiting: React.ReactEventHandler<HTMLVideoElement>;
  onPlay: React.ReactEventHandler<HTMLVideoElement>;
  onPause: React.ReactEventHandler<HTMLVideoElement>;
  onEnded: React.ReactEventHandler<HTMLVideoElement>;
  onError: React.ReactEventHandler<HTMLVideoElement>;
  onVolumeChange: React.ReactEventHandler<HTMLVideoElement>;
}

export const NativeSurface: React.FC<NativeSurfaceProps> = ({
  videoRef,
  fitMode,
  subSize,
  subStyle,
  subtitleColor,
  selectedSubtitle,
  renderedSubtitleUrl,
  subtitleTrackRef,
  onTimeUpdate,
  onLoadedMetadata,
  onCanPlay,
  onWaiting,
  onPlay,
  onPause,
  onEnded,
  onError,
  onVolumeChange,
}) => (
  <video
    ref={videoRef}
    onTimeUpdate={onTimeUpdate}
    onLoadedMetadata={onLoadedMetadata}
    onCanPlay={onCanPlay}
    onWaiting={onWaiting}
    onPlay={onPlay}
    onPause={onPause}
    onEnded={onEnded}
    onError={onError}
    onVolumeChange={onVolumeChange}
    className={`absolute inset-0 w-full h-full cursor-pointer ${
      fitMode === 'cover' ? 'object-cover' : 'object-contain'
    } sub-size-${subSize} sub-style-${subStyle} sub-color-${subtitleColor}`}
    playsInline
  >
    {renderedSubtitleUrl && (
      <track
        key={renderedSubtitleUrl}
        ref={subtitleTrackRef}
        kind="subtitles"
        src={renderedSubtitleUrl}
        srcLang={selectedSubtitle?.lang || 'en'}
        label={selectedSubtitle?.label || 'Subtitle'}
        default
        onLoad={(event) => {
          event.currentTarget.track.mode = 'showing';
        }}
      />
    )}
  </video>
);
