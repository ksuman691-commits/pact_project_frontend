'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Flag, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import BodyPortal from '@/components/BodyPortal';
import FitMedia from '@/components/media/FitMedia';
import ProfileLink, { OverlayClose } from '@/components/ProfileLink';
import ReportSheet from '@/components/ui/ReportSheet';
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose';
import { ago } from '@/lib/dareTime';
import { firstName } from '@/lib/dareView';
import { queryKeys } from '@/lib/queryKeys';
import { lockScroll } from '@/lib/scrollLock';
import { dareService } from '@/services/api';
import type { OpenDarePerson } from '@/types';

const REASONS = [
  { id: 'unsafe', label: 'Harmful or sexual', hint: 'Nudity, violence, or something dangerous' },
  { id: 'mean', label: 'Mean or humiliating', hint: 'Bullying, or someone who didn’t agree to be shown' },
  { id: 'spam', label: 'Spam', hint: 'Ads, or nothing to do with the dare' },
  { id: 'other', label: 'Something else', hint: 'Tell us in your own words' },
] as const;

interface ViewerProps {
  people: OpenDarePerson[];
  /** The dare_id of the person whose photo was tapped. */
  startAt: number;
  sender: boolean;
  onClose: () => void;
}

/** What people posted for a dare to everyone, full screen. Swipe through each photo and video, one person after the other. */
export default function OpenDareProofViewer(props: ViewerProps) {
  useBackToClose(true, props.onClose);
  return (
    <BodyPortal>
      <Viewer {...props} />
    </BodyPortal>
  );
}

/** Inside the portal, so the strip is on the page when it's moved to the photo that was tapped. */
function Viewer({ people, startAt, sender, onClose }: ViewerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const slides = people.flatMap((person) => person.proof_media.filter((m) => m.url).map((media, i, all) => ({ person, media, at: i + 1, of: all.length })));
  const first = Math.max(0, slides.findIndex((s) => s.person.dare_id === startAt));
  const [index, setIndex] = useState(first);
  const [reporting, setReporting] = useState<OpenDarePerson | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const go = (to: number) => {
    const el = strip.current;
    if (el) el.scrollTo({ left: to * el.clientWidth, behavior: 'smooth' });
  };
  const keys = useRef({ go, onClose, index, reporting });
  useEffect(() => {
    keys.current = { go, onClose, index, reporting };
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    const el = strip.current;
    if (el) el.scrollLeft = first * el.clientWidth;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      const now = keys.current;
      if (now.reporting) return;
      if (event.key === 'Escape') now.onClose();
      if (event.key === 'ArrowRight') now.go(now.index + 1);
      if (event.key === 'ArrowLeft') now.go(Math.max(0, now.index - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
      before?.focus?.({ preventScroll: true });
    };
    // Only where it opened; after that the finger decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The last one was deleted or reported while this was open.
  const empty = slides.length === 0;
  useEffect(() => {
    if (empty) keys.current.onClose();
  }, [empty]);
  if (empty) return null;

  const now = Math.min(index, slides.length - 1);
  const { person, at, of } = slides[now];
  const name = person.person.full_name || person.person.username || 'Someone';

  return (
    <>
      <OverlayClose.Provider value={onClose}>
        <div role="dialog" aria-modal="true" aria-label="What everyone posted" className="fixed inset-0 z-[100] flex flex-col bg-[#0F1014] text-white">
          <div className="flex items-center gap-1 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <ProfileLink username={person.person.username} className="flex min-w-0 flex-1 items-center gap-2.5 text-white">
              <Avatar name={name} avatarUrl={person.person.avatar_url} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold leading-[18px]">{person.is_me ? 'You' : name}</span>
                <span className="block text-[12.5px] leading-[17px] text-white/70">
                  {ago(person.posted_at)}
                  {of > 1 ? ` · ${at} of ${of}` : ''}
                </span>
              </span>
            </ProfileLink>
            {!person.is_me && (
              <button type="button" onClick={() => setReporting(person)} aria-label={`Report ${firstName(name)}'s proof`} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                <Flag className="size-[19px]" strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
            <button ref={closeButton} type="button" onClick={onClose} aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-full">
              <X className="size-[22px]" strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={strip}
              onScroll={(event) => {
                const el = event.currentTarget;
                if (el.clientWidth) setIndex(Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
              }}
              className="scrollbar-hide flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
              style={{ overscrollBehaviorX: 'contain' }}
            >
              {slides.map((slide, i) => (
                <div key={`${slide.person.dare_id}-${slide.at}`} className="relative h-full w-full shrink-0 snap-center snap-always" aria-hidden={i !== now}>
                  {/* Only the one on screen and its neighbours load. */}
                  {Math.abs(i - now) <= 1 && (
                    <FitMedia
                      src={slide.media.url as string}
                      video={slide.media.type === 'video'}
                      alt={`${slide.person.is_me ? 'Your' : `${firstName(slide.person.person.full_name || slide.person.person.username || 'Someone')}'s`} proof`}
                      soundButtonClassName="right-3 top-3"
                    />
                  )}
                </div>
              ))}
            </div>
            {/* No finger to swipe with on a computer. */}
            {now > 0 && (
              <button type="button" onClick={() => go(now - 1)} aria-label="Previous" className="absolute left-4 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 sm:flex">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
            )}
            {now < slides.length - 1 && (
              <button type="button" onClick={() => go(now + 1)} aria-label="Next" className="absolute right-4 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 sm:flex">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3.5">
            <p className="max-h-[30vh] min-w-0 flex-1 overflow-y-auto break-words text-[15px] leading-[1.4]">{person.proof_caption}</p>
            {sender ? (
              <button type="button" onClick={() => closeThenNavigate(onClose, () => router.push(`/dares/${person.dare_id}`))} className="h-11 shrink-0 rounded-full bg-white px-4 text-[13px] font-bold text-[#20232B]">
                Open {firstName(name)}&apos;s dare
              </button>
            ) : (
              slides.length > 1 && (
                <span className="shrink-0 text-[12.5px] tabular-nums text-white/70">
                  {now + 1} / {slides.length}
                </span>
              )
            )}
          </div>
        </div>
      </OverlayClose.Provider>
      {reporting && (
        <ReportSheet
          layer="top"
          onClose={() => setReporting(null)}
          title={`Report ${firstName(reporting.person.full_name || reporting.person.username || 'this')}'s proof`}
          sub="They won't know it was you. You stay in the dare."
          reasons={REASONS}
          note={500}
          noteNeededFor="other"
          action="Report"
          onSend={async (reason, note) => {
            try {
              await dareService.reportProof(reporting.dare_id, reason, note);
              toast.success("Reported. You won't see it again.");
              await queryClient.invalidateQueries({ queryKey: queryKeys.dares.peopleAll() });
              return true;
            } catch (error: any) {
              const detail = error?.response?.data?.detail;
              toast.error(typeof detail === 'string' ? detail : "Couldn't send that report. Try again.");
              return false;
            }
          }}
        />
      )}
    </>
  );
}
