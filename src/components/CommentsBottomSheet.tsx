'use client';

import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { OverlayClose } from './ProfileLink';
import CommentSection, { type CommentPhoto } from './CommentSection';
import type { MomentQuestion } from '@/services/api';
import { cleanTitle } from '@/lib/titleCase';
import { useBackToClose } from '@/hooks/useBackToClose';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import type { Per } from '@/lib/finishRule';

interface CommentsBottomSheetProps {
  pactId: number;
  pactTitle?: string;
  commentCount: number;
  isOpen: boolean;
  onClose: () => void;
  /** Reports the new total as people add or delete comments and replies. */
  onCountChange?: (count: number) => void;
  aboveViewer?: boolean;
  /** A comment or reply to scroll to and highlight (from a notification). */
  focusCommentId?: number | null;
  /** The latest moment's question, pinned above that day's comments. */
  question?: MomentQuestion | null;
  askerName?: string;
  creatorId?: number | null;
  /** A weekly or monthly pact: its comments say Week 2, not Day 9. */
  per?: Per;
  /** The day on screen: new comments belong to it, and its comments come first. */
  day?: number | null;
  /** The photo on screen: the sheet opens on its comments. */
  photo?: CommentPhoto | null;
  onPhotoCountChange?: (id: number, count: number) => void;
}

/**
 * Comments for a pact, in a sheet. The sheet is portalled to document.body:
 * the `.pact-list-item` wrapper every list card sits in leaves a transform
 * behind that would trap a `fixed inset-0` overlay inside the card.
 */
export default function CommentsBottomSheet({
  pactId,
  pactTitle,
  commentCount,
  isOpen,
  onClose,
  onCountChange,
  aboveViewer = false,
  focusCommentId = null,
  question = null,
  askerName,
  creatorId = null,
  per = false,
  day = null,
  photo = null,
  onPhotoCountChange,
}: CommentsBottomSheetProps) {
  useBackToClose(isOpen, onClose);
  const keyboard = useKeyboardInset(isOpen);
  if (typeof document === 'undefined') return null;

  return createPortal(
    <OverlayClose.Provider value={onClose}>
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            type="button"
            aria-label="Close comments"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`fixed inset-0 ${aboveViewer ? 'z-[110]' : 'z-[60]'} cursor-default bg-[rgba(15,16,20,0.55)]`}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            // As tall as its comments (at least 44% of the screen, at most 78%), like Instagram's
            // sheet: one comment no longer sits above a screen of empty space. While typing it
            // sits on the keyboard and fits the space above it, so the comments stay in view.
            className={`fixed inset-x-0 ${aboveViewer ? 'z-[111]' : 'z-[61]'} mx-auto flex max-w-md flex-col overflow-hidden rounded-t-[28px] ${keyboard.height ? '' : 'max-h-[78dvh] min-h-[44dvh]'}`}
            style={{
              background: 'var(--card)',
              color: '#20232B',
              bottom: keyboard.inset,
              ...(keyboard.height ? { height: Math.max(220, keyboard.height - 16) } : null),
              transition: 'bottom 120ms ease-out, height 120ms ease-out',
            }}
            role="dialog"
            aria-label="Comments"
          >
            <div className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full" style={{ background: '#E3E6EB' }} />
            <div className="relative flex shrink-0 items-center justify-center px-12 pb-2 pt-1.5">
              <div className="min-w-0 text-center">
                <div className="text-[15px] font-extrabold tracking-[-0.005em]">Comments</div>
                {(photo || pactTitle) && <div className="truncate text-[12.5px] font-medium" style={{ color: '#5F6572' }}>{photo ? photo.label : cleanTitle(pactTitle ?? '')}</div>}
              </div>
              <button type="button" onClick={onClose} aria-label="Close comments" className="absolute right-1.5 top-0 flex size-11 items-center justify-center">
                <X className="size-5" strokeWidth={2.2} />
              </button>
            </div>
            <div className="h-px shrink-0" style={{ background: '#E3E6EB' }} />
            <CommentSection
              pactId={pactId}
              initialCount={commentCount}
              onCountChange={onCountChange}
              focusCommentId={focusCommentId}
              question={question}
              askerName={askerName}
              creatorId={creatorId}
              day={day}
              per={per}
              photo={photo}
              onPhotoCountChange={onPhotoCountChange}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
    </OverlayClose.Provider>,
    document.body
  );
}
