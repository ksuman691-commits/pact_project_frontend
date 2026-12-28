'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import FitMedia from '@/components/media/FitMedia';
import { useFit } from '@/components/media/fit';
import MomentGif from '@/components/MomentGif';
import { TextPostSlide } from '@/components/pacts/TextPost';
import type { PactText } from '@/lib/api/pactTexts';
import ProofCarousel from './ProofCarousel';

/** The newest comment under one photo. */
export type PhotoComment = { id: number; user_id: number; username: string; full_name?: string | null; text: string };

interface Proof {
  /** "t12" for text post 12. */
  id: number | string;
  url: string;
  type: 'image' | 'video' | 'text';
  /** The text post, when the slide is words instead of a photo. */
  post?: PactText;
  description?: string;
  gif?: string | null;
  /** Comments on this photo; null when the server doesn't say. */
  commentCount?: number | null;
  latestComment?: PhotoComment | null;
  uploadedAt?: string;
  uploader?: string;
  /** The poster's display name, when the server sends one. */
  uploaderName?: string;
  day?: number;
}

export interface GalleryTile {
  id: number | string;
  url: string;
  type: 'image' | 'video' | 'text';
  post?: PactText;
  description?: string;
  gif?: string | null;
  /** Comments on this photo; null when the server doesn't say. */
  commentCount?: number | null;
  latestComment?: PhotoComment | null;
  uploadedAt?: string;
  uploader?: string;
  uploaderName?: string;
  day?: number;
  kind: 'proof' | 'text';
}

/** Text posts as gallery items, to go in with the photos. */
export function textItems(posts: PactText[]): Proof[] {
  return posts.map((post) => ({
    id: `t${post.id}`,
    url: '',
    type: 'text',
    post,
    commentCount: post.comment_count,
    latestComment: post.latest_comment,
    uploadedAt: post.created_at,
    uploader: post.username,
    uploaderName: post.full_name ?? undefined,
    day: post.day_number ?? undefined,
  }));
}

/** Proofs as gallery tiles, most recent first, except that a photo always leads: a newer text comes right after it. The feed card's hero and the full-screen carousel both use this. */
export function buildGalleryTiles(proofs: Proof[]): GalleryTile[] {
  const tiles = proofs
    .map((proof): GalleryTile => ({
      id: proof.id,
      url: proof.url,
      type: proof.type,
      post: proof.post,
      description: proof.description,
      gif: proof.gif,
      commentCount: proof.commentCount,
      latestComment: proof.latestComment,
      uploadedAt: proof.uploadedAt,
      uploader: proof.uploader,
      uploaderName: proof.uploaderName,
      day: proof.day,
      kind: proof.type === 'text' ? 'text' : 'proof',
    }))
    .sort((a, b) => {
      const aTime = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
      const bTime = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
      return bTime - aTime;
    });
  const lead = tiles.findIndex((tile) => tile.type !== 'text');
  if (lead > 0) tiles.unshift(...tiles.splice(lead, 1));
  return tiles;
}

interface PactGalleryProps {
  proofs: Proof[];
  /** Aspect ratio of each slide — square for the detail-page strip, 4/5 for the feed hero. */
  aspectClassName?: string;
  /**
   * Fires with the index of whichever slide the browser currently considers
   * "in view" — derived from real scroll position via IntersectionObserver,
   * not from state this component has to keep synced with what's on screen.
   * The parent (e.g. the feed hero's story-dot row) is free to just display
   * whatever index this reports; it never has to command the scroll
   * position itself.
   */
  onActiveIndexChange?: (index: number) => void;
  /**
   * When false, tiles are non-interactive (no tap-to-open lightbox) — used
   * in the feed hero, where a tap on the photo should fall through to the
   * card's own tap-to-open-detail handler instead.
   */
  interactive?: boolean;
  /**
   * 'below' (default) lays the dot row out under the strip, adding its own
   * height — right for the detail-page strip. 'overlay' floats the dots
   * over the bottom of the image instead, for use inside a fixed-aspect
   * container like the feed hero, where extra layout height isn't available.
   * 'none' renders no dots at all — used by the feed hero, which draws its
   * own story-bar indicator fed by onActiveIndexChange instead.
   */
  dotsPosition?: 'below' | 'overlay' | 'none';
  /** Hides the corner "Day N" / "Proof" badge on proof photos . The feed card draws its own. */
  hideProofBadge?: boolean;
  /** Fills the parent's height instead of sizing itself via aspectClassName — used by the feed hero. */
  fillHeight?: boolean;
  /** A normal upright phone video fills the slide however short it is (see fit.ts). */
  uprightFills?: boolean;
  /** An "Every week" pact: a text post's menu says Week 2, not Day 9. */
  weekly?: boolean;
  /**
   * Extra non-tile slide appended after the real photos/cheers — used by
   * FeedPactCard's "+ Add today" CTA when there's already at least one
   * proof photo but today's hasn't been submitted yet. Counted as its own
   * slide in the dot row below so the dots always match what's actually
   * swipeable, even though it isn't a GalleryTile itself.
   */
  trailingSlot?: React.ReactNode;
}

/** A feed photo: fills the card, or is shown whole over a blurred copy when filling would cut it (media/fit.ts). */
function TilePhoto({ src, alt, eager, onError }: { src: string; alt: string; eager: boolean; onError: () => void }) {
  const { frameRef, onShape, whole } = useFit();
  const sizes = '(max-width: 768px) 100vw, 480px';
  return (
    <span ref={frameRef} data-whole={whole || undefined} className="absolute inset-0 block overflow-hidden">
      {whole && <Image src={src} alt="" fill sizes={sizes} draggable={false} className="scale-110 object-cover opacity-60 blur-2xl" />}
      <Image
        src={src}
        alt={alt}
        fill
        className={whole ? 'object-contain' : 'object-cover object-[50%_15%]'}
        sizes={sizes}
        loading={eager ? 'eager' : 'lazy'}
        draggable={false}
        onLoad={(event) => onShape(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
        onError={onError}
      />
    </span>
  );
}

/**
 * Unified Instagram-style photo strip combining proof submissions and cheers
 * into one horizontally swipeable carousel, sorted most-recent-first. Lives
 * directly in the pact card body — no header/label, no grid framing — so it
 * reads as part of the post rather than a separate "Gallery" section. Reused
 * as-is for both the feed card's hero slot and the pact detail page, so
 * there is exactly one photo display per pact, not two.
 *
 * Paging is handled entirely by native CSS scroll-snap (`overflow-x-auto` +
 * `snap-x snap-mandatory` on the row, `snap-center` on each tile) instead of
 * a hand-built pointer-drag + CSS-transform system. The previous custom
 * implementation caused three separate rounds of real bugs, all stemming
 * from the same root cause — reimplementing what the browser already does
 * natively and correctly:
 *   1. A swipe-vs-tap-to-navigate "ghost click" conflict, needing a manual
 *      didDragRef flag to suppress the browser's own synthesized click after
 *      a drag.
 *   2. A swipe-vs-native-scroll race on real touch devices, where a fast
 *      flick could kick off native momentum scrolling on the "controlled"
 *      strip even though it was meant to be driven only by JS, landing on a
 *      different slide than the JS-tracked index and desyncing the dots.
 *   3. A blank slide 2/3 on Android TWA/WebView Chromium builds, because a
 *      manually-positioned `transform: translateX(...)` strip has no
 *      inherent reason to be composited/painted the way a real native
 *      scroll position does, and needed a `will-change: transform` hint as
 *      a workaround.
 * Native scroll-snap has none of these failure modes by construction: the
 * browser already distinguishes a scroll gesture from a tap before firing
 * (or suppressing) `click`, there's only one scrolling system (not two
 * racing each other), and a real scroll position is exactly what the
 * browser's own compositor is built to paint correctly.
 */
export default function PactGallery({
  proofs,
  aspectClassName = 'aspect-square',
  onActiveIndexChange,
  interactive = true,
  dotsPosition = 'below',
  hideProofBadge = false,
  fillHeight = false,
  uprightFills = false,
  weekly = false,
  trailingSlot,
}: PactGalleryProps) {
  const [carouselOpen, setCarouselOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  // A genuine image load failure (expired signed URL, network drop) used to
  // fail completely silently — the <img> just never painted, leaving a bare
  // slide with no error icon and no indication anything went wrong, which
  // is indistinguishable from a paint/compositing glitch by looking at the
  // screen alone. Tracking failures here surfaces a visible, tappable retry
  // state instead, so a real failure is diagnosable rather than a silent
  // blank tile.
  const [failedTileKeys, setFailedTileKeys] = useState<Set<string>>(() => new Set());
  const scrollerRef = useRef<HTMLDivElement>(null);
  // Ref-mirrors the latest callback so the IntersectionObserver effect below
  // can depend only on `tiles.length` (recreate the observer when the slide
  // count actually changes) without also tearing it down and rebuilding it
  // on every render just because the parent passed a fresh closure.
  const onActiveIndexChangeRef = useRef(onActiveIndexChange);
  useEffect(() => {
    onActiveIndexChangeRef.current = onActiveIndexChange;
  }, [onActiveIndexChange]);

  const tiles: GalleryTile[] = useMemo(() => buildGalleryTiles(proofs), [proofs]);
  // Total swipeable slide count — real tiles plus the optional trailing
  // "+ Add today" slot, which isn't a GalleryTile but still occupies a real
  // scroll-snap child and therefore needs its own dot.
  const slideCount = tiles.length + (trailingSlot ? 1 : 0);
  const firstTileId = tiles[0]?.id;
  const lastTileId = tiles[tiles.length - 1]?.id;

  // The single source of truth for "which slide is active" is the browser's
  // own scroll position, read via IntersectionObserver rather than tracked
  // in JS state that has to be kept perfectly in sync with a hand-rolled
  // drag gesture. Whichever tile has the greatest intersection ratio with
  // the scroller this observation cycle is the active one; a fast scroll
  // can cross multiple thresholds in the same frame, so picking the single
  // most-visible tile (rather than reacting to each entry independently)
  // avoids the dot flickering between two indices mid-scroll.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    if (slideCount <= 1) {
      setActiveSlide(0);
      onActiveIndexChangeRef.current?.(0);
      return;
    }

    const items = Array.from(scroller.children) as HTMLElement[];
    const ratios = new Map<HTMLElement, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          ratios.set(entry.target as HTMLElement, entry.intersectionRatio);
        });
        let bestIndex = 0;
        let bestRatio = -1;
        items.forEach((item, index) => {
          const ratio = ratios.get(item) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestIndex = index;
          }
        });
        setActiveSlide(bestIndex);
        onActiveIndexChangeRef.current?.(bestIndex);
      },
      { root: scroller, threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
    // Deliberately keyed on tile identity (via length + first/last id) plus
    // slideCount (covers the trailing "+ Add today" slot appearing or
    // disappearing) so a pact swap that still happens to have the same
    // slide count (rare, but possible) still tears down and rebuilds the
    // observer against the new DOM nodes rather than silently observing
    // stale ones.
  }, [slideCount, firstTileId, lastTileId]);

  // A new newest photo (just posted, or the first one deleted) goes back to the start.
  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: 0 });
  }, [firstTileId]);

  // No JS swipe helper here: it fired its own smooth scroll while the browser's
  // snap animation was still running, and on Android the two fought, so the
  // next photo jumped into place instead of sliding. The browser's own
  // scroll-snap follows the finger and settles by itself; snap-always keeps a
  // fast flick to one photo at a time.

  if (tiles.length === 0 && !trailingSlot) return null;

  const handleTileClick = (index: number) => {
    if (!interactive) return;
    setSelectedIndex(index);
    setCarouselOpen(true);
  };

  const scrollToIndex = (index: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const target = scroller.children[index] as HTMLElement | undefined;
    target?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const Tile = interactive ? 'button' : 'div';

  return (
    <>
      <div className={`relative ${fillHeight ? 'h-full' : ''}`}>
        <div
          ref={scrollerRef}
          // Reachable by keyboard: the arrow keys move between the photos.
          {...(slideCount > 1 ? { tabIndex: 0, role: 'group', 'aria-label': `Photos, ${slideCount}` } : {})}
          className={`flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            fillHeight ? 'h-full' : ''
          }`}
        >
          {tiles.map((tile, index) => (
            <Tile
              key={`${tile.kind}-${tile.id}`}
              type={interactive ? 'button' : undefined}
              onClick={interactive ? () => handleTileClick(index) : undefined}
              aria-label={
                interactive
                  ? `${tile.type === 'video' ? 'Video proof' : 'Photo proof'}${tile.day != null ? `, day ${tile.day}` : ''}`
                  : undefined
              }
              className={`cp-media-loading group relative ${fillHeight ? 'h-full' : aspectClassName} w-full flex-shrink-0 snap-center snap-always overflow-hidden bg-white/5 text-left focus:outline-none ${
                interactive ? 'rounded-2xl' : ''
              }`}
            >
              {tile.type === 'text' ? (
                tile.post && <TextPostSlide post={tile.post} weekly={weekly} />
              ) : tile.type === 'image' ? (
                failedTileKeys.has(`${tile.kind}-${tile.id}`) ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFailedTileKeys((prev) => {
                        const next = new Set(prev);
                        next.delete(`${tile.kind}-${tile.id}`);
                        return next;
                      });
                    }}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#ECEEF2] text-[13px] font-semibold text-[var(--ink)]"
                  >
                    <span>Photo failed to load</span>
                    <span className="font-medium text-[var(--muted)]">Tap to retry</span>
                  </button>
                ) : (
                  <TilePhoto
                    src={tile.url}
                    alt={tile.description || 'Proof'}
                    // The photo on screen and its neighbours load now, so a swipe
                    // slides onto a photo that's already there instead of one
                    // that pops in; the rest wait until they're near.
                    eager={Math.abs(index - activeSlide) <= 1}
                    onError={() =>
                      setFailedTileKeys((prev) => new Set(prev).add(`${tile.kind}-${tile.id}`))
                    }
                  />
                )
              ) : (
                <div className="relative h-full w-full cp-media-loading bg-[var(--ink)]">
                  {/* Plays muted while on screen. The tile is itself a button (opens the viewer
                      with sound), so the sound toggle lives there, not here. */}
                  <FitMedia src={tile.url} video soundButton={false} uprightFills={uprightFills} />
                </div>
              )}

              {tile.gif && <MomentGif name={tile.gif} size={84} className="pointer-events-none absolute bottom-12 right-3 z-10" />}

              {!hideProofBadge && (
                <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-[var(--pact-violet)] px-2.5 py-1 text-[10px] font-bold text-white">
                  {tile.day != null ? `Day ${tile.day}` : 'Proof'}
                </span>
              )}
            </Tile>
          ))}
          {trailingSlot && (
            <div className={`flex-shrink-0 snap-center ${fillHeight ? 'h-full' : aspectClassName} w-full`}>
              {trailingSlot}
            </div>
          )}
        </div>

        {slideCount > 1 && dotsPosition !== 'none' && (
          <div
            className={
              dotsPosition === 'overlay'
                ? 'pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5'
                : 'mt-2 flex items-center justify-center gap-1.5'
            }
          >
            {Array.from({ length: slideCount }).map((_, index) => (
              <button
                key={`dot-${index}`}
                type="button"
                aria-label={`Go to photo ${index + 1}`}
                onClick={() => scrollToIndex(index)}
                className={`pointer-events-auto h-1.5 rounded-full transition-all ${
                  index === activeSlide
                    ? `w-4 ${dotsPosition === 'overlay' ? 'bg-white' : 'bg-[var(--pact-violet)]'}`
                    : `w-1.5 ${dotsPosition === 'overlay' ? 'bg-white/40' : 'bg-white/25'}`
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {interactive && (
        <ProofCarousel proofs={tiles.filter((tile): tile is GalleryTile & { id: number; type: 'image' | 'video' } => tile.type !== 'text')} isOpen={carouselOpen} onClose={() => setCarouselOpen(false)} initialIndex={selectedIndex} />
      )}
    </>
  );
}
