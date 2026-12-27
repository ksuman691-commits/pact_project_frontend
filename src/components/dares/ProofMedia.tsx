'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import WholeMedia from '@/components/media/WholeMedia';

/**
 * The proof for a dare, whole and edge to edge: one video, one photo, or up to 4 photos to swipe.
 * With several, the height follows your finger from one photo's shape to the next, so none of
 * them is cut or padded.
 */
export default function ProofMedia({ urls, video = false, title, onFail }: { urls: string[]; video?: boolean; title: string; onFail?: () => void }) {
  if (video) return <WholeMedia src={urls[0]} video />;
  if (urls.length > 1) return <Strip urls={urls} title={title} onFail={onFail} />;
  return <WholeMedia src={urls[0]} alt={`Proof for ${title}`} onError={onFail} />;
}

function Strip({ urls, title, onFail }: { urls: string[]; title: string; onFail?: () => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const follow = useCallback(() => {
    const el = strip.current;
    if (!el || !el.clientWidth) return;
    const slides = Array.from(el.children) as HTMLElement[];
    const at = Math.min(slides.length - 1, Math.max(0, el.scrollLeft / el.clientWidth));
    const from = Math.floor(at);
    const to = Math.min(slides.length - 1, from + 1);
    const height = slides[from].offsetHeight + (slides[to].offsetHeight - slides[from].offsetHeight) * (at - from);
    if (height > 0) el.style.height = `${Math.round(height)}px`;
    setIndex(Math.round(at));
  }, []);

  // Photos get their real height as they load, and again when the screen turns.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const watch = new ResizeObserver(follow);
    Array.from(el.children).forEach((slide) => watch.observe(slide));
    follow();
    return () => watch.disconnect();
  }, [follow, urls.length]);

  return (
    <div className="relative">
      <div ref={strip} onScroll={follow} className="scrollbar-hide flex snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden" style={{ overscrollBehaviorX: 'contain' }}>
        {urls.map((url, i) => (
          <div key={url} className="w-full shrink-0 snap-center">
            <WholeMedia src={url} alt={`Proof ${i + 1} of ${urls.length} for ${title}`} loading={i === 0 ? undefined : 'lazy'} onError={i === 0 ? onFail : undefined} />
          </div>
        ))}
      </div>
      <span className="pointer-events-none absolute right-3 top-3 z-[1] rounded-full bg-black/55 px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-white">
        {index + 1} / {urls.length}
      </span>
    </div>
  );
}
