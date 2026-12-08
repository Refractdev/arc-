import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  variant?: 'poster' | 'backdrop' | 'logo';
  priority?: 'high' | 'auto';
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

function buildCandidates(src?: string, fallbackSrc?: string): string[] {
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

  pushUnique(fallbackSrc);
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
  priority = 'auto',
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const candidates = useMemo(
    () => buildCandidates(src, fallbackSrc),
    [src, fallbackSrc]
  );

  const [candidateIdx, setCandidateIdx] = useState(0);
  const currentUrl = candidates[candidateIdx];

  const [hasError, setHasError] = useState(() => candidates.length === 0);
  const [loaded, setLoaded] = useState(() =>
    Boolean(currentUrl && loadedImageUrls.has(currentUrl))
  );

  useEffect(() => {
    setCandidateIdx(0);
    if (candidates.length === 0) {
      setHasError(true);
      setLoaded(false);
    } else {
      setHasError(false);
      setLoaded(loadedImageUrls.has(candidates[0]));
    }
  }, [candidates]);

  useEffect(() => {
    if (!currentUrl) {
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

    // Safety fallback only if external CDN completely hangs for 10s
    const stallTimer = window.setTimeout(() => {
      const current = imgRef.current;
      if (current && current.complete && current.naturalWidth > 0) {
        loadedImageUrls.add(currentUrl);
        setLoaded(true);
      } else if (candidateIdx + 1 < candidates.length) {
        setCandidateIdx((prev) => prev + 1);
      } else {
        setHasError(true);
      }
    }, 10000);

    return () => window.clearTimeout(stallTimer);
  }, [currentUrl, candidateIdx, candidates.length]);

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
    } else {
      setHasError(true);
    }
  };

  if (!currentUrl || hasError) {
    if (variant === 'logo') return null;

    return (
      <div
        className={`flex flex-col items-center justify-center text-center p-3 select-none ${className}`}
        style={{
          backgroundColor: 'var(--color-surface-1)',
        }}
      >
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center mb-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <Film className="w-5 h-5" />
        </div>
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
      className={`relative overflow-hidden ${className}`}
      style={{ backgroundColor: 'var(--color-surface-1)' }}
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
        className={`w-full h-full object-cover transition-opacity duration-150 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {!loaded && <div className="absolute inset-0 arc-shimmer" />}
    </div>
  );
};
