'use client'

import type { ReactNode } from 'react'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'

/** A bottom sheet for the chat screens; closes on back. */
export default function ChatSheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  useBackToClose(open, onClose)
  if (!open) return null
  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={label}>
        <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" style={{ background: 'rgba(23,24,29,0.52)' }} />
        <div
          className="relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[22px] bg-[var(--card)] px-5 pt-3 text-[var(--ink)]"
          style={{ boxShadow: '0 -12px 30px -12px rgba(23,24,29,0.35)', paddingBottom: 'max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem))' }}
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--seat-border)]" aria-hidden="true" />
          {children}
        </div>
      </div>
    </BodyPortal>
  )
}
