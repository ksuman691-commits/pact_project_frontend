'use client'

import { useRouter } from 'next/navigation'
import CircleMark from '@/components/brand/CircleMark'
import { welcomeDone } from '@/lib/welcome'

/** Top of Home, once, right after sign-up: what a pact is, then start one or look around. */
export default function WelcomeCard({ firstName }: { firstName: string }) {
  const router = useRouter()
  const button = 'flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full px-5 text-[14px] font-bold transition active:scale-[0.97]'
  return (
    <div role="region" aria-label="Welcome" className="mt-1 rounded-[22px] border border-[var(--edge)] bg-[var(--card)] p-4 text-[var(--ink)]">
      <div className="flex items-center gap-3">
        <CircleMark size={34} animation="draw" />
        <h2 className="min-w-0 break-words text-[19px] font-extrabold leading-[1.2] tracking-[-0.015em]">{firstName ? `Welcome, ${firstName}` : 'Welcome to CirclePact'}</h2>
      </div>
      <p className="mt-2.5 text-[14.5px] leading-[1.5]">A pact is one thing you&apos;ll do for a set number of days, with a photo each day to show for it.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            welcomeDone()
            router.push('/pacts/create?first=1')
          }}
          className={`${button} bg-[var(--navy)] text-white`}
        >
          Start my first pact
        </button>
        <button type="button" onClick={welcomeDone} className={`${button} border border-[var(--edge-btn)] bg-[var(--card)] text-[var(--ink)]`}>
          Look around
        </button>
      </div>
    </div>
  )
}
