import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import type { MediaType } from '../types';
import { fetchMetaDetails } from '../services/addonService';
import { getCachedArtwork, setCachedArtwork } from '../services/storage';

interface MediaImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  variant?: 'poster' | 'backdrop' | 'logo';
  fit?: 'cover' | 'contain';
  priority?: 'high' | 'auto';
  mediaId?: string;
  mediaType?: MediaType;
}

// Track URLs that have already decoded cleanly in this session so re-renders render at 0ms
const loadedImageUrls = new Set<string>();

function normalizeImgUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  if (trimmed.startsWith('https://')) return trimmed;
  return undefined;
}

function buildCandidates(src?: string, fallbackSrc?: string, mediaId?: string, variant: 'poster' | 'backdrop' | 'logo' = 'poster'): string[] {
  const list: string[] = [];
  const pushUnique = (u?: string) => {
    const normalized = normalizeImgUrl(u);
    if (normalized && !list.includes(normalized)) {
      list.push(normalized);
    }
  };

  const primary = normalizeImgUrl(src);
  pushUnique(primary);

  // Add alternate metahub resolution as automatic backup if one 404s
  if (primary?.includes('images.metahub.space/poster/small/')) {
    pushUnique(primary.replace('/poster/small/', '/poster/medium/'));
  } else if (primary?.includes('images.metahub.space/poster/medium/')) {
    pushUnique(primary.replace('/poster/medium/', '/poster/small/'));
  } else if (primary?.includes('images.metahub.space/background/large/')) {
    pushUnique(primary.replace('/background/large/', '/background/medium/'));
  }

  const resolvedId = mediaId || primary?.match(/images\.metahub\.space\/(?:poster|background)\/(?:small|medium|large)\/([^/]+)\//)?.[1];
  if (resolvedId) {
    if (variant === 'backdrop') {
      pushUnique(`https://images.metahub.space/background/large/${encodeURIComponent(resolvedId)}/img`);
      pushUnique(`https://images.metahub.space/background/medium/${encodeURIComponent(resolvedId)}/img`);
    } else if (variant === 'poster') {
      pushUnique(`https://images.metahub.space/poster/small/${encodeURIComponent(resolvedId)}/img`);
      pushUnique(`https://images.metahub.space/poster/medium/${encodeURIComponent(resolvedId)}/img`);
    }
  }

  if (variant !== 'poster' || normalizeImgUrl(fallbackSrc)?.includes('/poster/')) pushUnique(fallbackSrc);
  return list;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
  fallbackTitle,
  fallbackSubtitle,
  variant = 'poster',
  fit,
  priority = 'auto',
  mediaId,
  mediaType = 'movie',
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const baseCandidates = useMemo(
    () => buildCandidates(src, fallbackSrc, mediaId, variant),
    [src, fallbackSrc, mediaId, variant]
  );
  const [metadataCandidate, setMetadataCandidate] = useState<string | null>(null);
  const candidates = useMemo(
    () => metadataCandidate && !baseCandidates.includes(metadataCandidate) ? [...baseCandidates, metadataCandidate] : baseCandidates,
    [baseCandidates, metadataCandidate]
  );
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [needsMetadata, setNeedsMetadata] = useState(false);
  const metadataTriedRef = useRef(false);
  const currentUrl = candidates[candidateIdx];

  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(() =>
    Boolean(currentUrl && loadedImageUrls.has(currentUrl))
  );

  useEffect(() => {
    setMetadataCandidate(null);
    setCandidateIdx(0);
    setNeedsMetadata(false);
    metadataTriedRef.current = false;
    if (baseCandidates.length === 0) {
      setHasError(false);
      setLoaded(false);
    } else {
      setHasError(false);
      setLoaded(loadedImageUrls.has(baseCandidates[0]));
    }
  }, [baseCandidates]);

  useEffect(() => {
    if (!needsMetadata || metadataTriedRef.current || !mediaId) return;
    let active = true;
    metadataTriedRef.current = true;
    const resolve = async () => {
      const cached = await getCachedArtwork(mediaId, mediaType, variant === 'backdrop' ? 'backdrop' : 'poster');
      let url = normalizeImgUrl(cached || undefined);
      if (!url) {
        const meta = await fetchMetaDetails(mediaId, mediaType);
        url = normalizeImgUrl(variant === 'backdrop' ? meta?.background || meta?.poster : meta?.poster);
        if (url) await setCachedArtwork(mediaId, mediaType, variant === 'backdrop' ? 'backdrop' : 'poster', url);
      }
      if (!active) return;
      if (url && !baseCandidates.includes(url)) {
        setMetadataCandidate(url);
        setCandidateIdx(baseCandidates.length);
        setNeedsMetadata(false);
      } else {
        setNeedsMetadata(false);
        setHasError(true);
      }
    };
    void resolve();
    return () => { active = false; };
  }, [needsMetadata, mediaId, mediaType, variant, baseCandidates]);

  useEffect(() => {
    if (!currentUrl) {
      if (mediaId && !metadataTriedRef.current) {
        setNeedsMetadata(true);
        return;
      }
      setHasError(true);
      setLoaded(false);
      return;
    }

    if (loadedImageUrls.has(currentUrl)) {
      setLoaded(true);
      setHasError(false);
      return;
    }

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedImageUrls.add(currentUrl);
      setLoaded(true);
      setHasError(false);
      return;
    }

    setLoaded(false);
    setHasError(false);

    // Move to the next artwork candidate quickly when a CDN stalls.
    const stallTimer = window.setTimeout(() => {
      const current = imgRef.current;
      if (current && current.complete && current.naturalWidth > 0) {
        loadedImageUrls.add(currentUrl);
        setLoaded(true);
      } else if (candidateIdx + 1 < candidates.length) {
        setCandidateIdx((prev) => prev + 1);
      } else if (mediaId && !metadataTriedRef.current) {
        setNeedsMetadata(true);
      } else {
        setHasError(true);
      }
    }, 4500);

    return () => window.clearTimeout(stallTimer);
  }, [currentUrl, candidateIdx, candidates.length, mediaId]);

  const handleLoad = () => {
    if (currentUrl) {
      loadedImageUrls.add(currentUrl);
    }
    setLoaded(true);
    setHasError(false);
  };

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => prev + 1);
      setLoaded(false);
    } else if (mediaId && !metadataTriedRef.current) {
      setNeedsMetadata(true);
      setHasError(false);
    } else {
      setHasError(true);
    }
  };

  if (!currentUrl || hasError) {
    if (variant === 'logo') return null;

    return (
      <div
        className={`arc-image-failed pointer-events-none flex flex-col items-center justify-center text-center p-3 select-none ${className}`}
        style={{
          backgroundColor: 'var(--color-surface-1)',
          aspectRatio: variant === 'poster' ? '2 / 3' : undefined,
        }}
      >
        <Film className="mb-2 h-[18px] w-[18px] opacity-50" aria-hidden="true" />
        {fallbackTitle && (
          <p
            className="type-caption font-semibold line-clamp-2 leading-tight px-1"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {fallbackTitle}
          </p>
        )}
        {fallbackSubtitle && (
          <p
            className="type-caption2 mt-1"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {fallbackSubtitle}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden pointer-events-none ${className}`}
      style={{ backgroundColor: 'var(--color-surface-1)', aspectRatio: variant === 'poster' ? '2 / 3' : undefined }}
    >
      <img
        ref={imgRef}
        src={currentUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority === 'high' ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority === 'high' ? 'high' : 'auto'}
        onLoad={handleLoad}
        onError={handleError}
        className={`w-full h-full ${fit === 'contain' || variant === 'logo' ? 'object-contain' : 'object-cover'} object-center transition-opacity duration-150 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {!loaded && <div className="absolute inset-0 arc-shimmer" />}
    </div>
  );
};

