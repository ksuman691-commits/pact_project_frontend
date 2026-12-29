'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Camera, CircleFadingPlus, Download, Send, X } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/store/auth'
import LogoSpinner from '@/components/LogoSpinner'
import { DaysCard, IntroCard, PactsCard, PeopleCard, StreakCard, TONE_OF, cardsFor } from '@/components/wrapped/WrappedCards'
import { buildWrappedCard, saveWrapped, shareToInstagramStory, shareWrapped, wrappedService, type Wrapped } from '@/lib/wrapped'
import { storyKeys } from '@/hooks/useStories'
import { shareOrigin, shareUrl } from '@/lib/siteUrl'

const CARD_MS = 6000

function ShareCard({ data, link }: { data: Wrapped; link: string }) {
  const queryClient = useQueryClient()
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [posting, setPosting] = useState(false)
  const [posted, setPosted] = useState(false)
  const [igHelp, setIgHelp] = useState<'sheet' | 'saved' | null>(null)

  useEffect(() => {
    let url: string | null = null
    buildWrappedCard(data)
      .then((b) => {
        setBlob(b)
        url = URL.createObjectURL(b)
        setPreview(url)
      })
      .catch(() => toast.error("Couldn't make the picture"))
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [data])

  const postMoment = async () => {
    if (!blob || posting) return
    setPosting(true)
    try {
      await wrappedService.postMoment(blob, data.year)
      setPosted(true)
      toast.success('Posted. Your followers see it in Moments for 24 hours.')
      void queryClient.invalidateQueries({ queryKey: storyKeys.all })
    } catch (error: any) {
      toast.error(typeof error?.response?.data?.detail === 'string' ? error.response.data.detail : "Couldn't post. Try again.")
    } finally {
      setPosting(false)
    }
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  const button = 'flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[13.5px] font-extrabold active:scale-[0.97] disabled:opacity-50'

  return (
    <div className="flex flex-1 flex-col" onClick={stop} onPointerDown={stop}>
      <div className="mx-auto mt-3 aspect-[9/16] h-[min(46dvh,420px)] overflow-hidden rounded-[18px] bg-[#243B70] shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={`My ${data.year} on CirclePact: ${data.days_shown_up} days shown up`} className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center">
            <LogoSpinner size={18} />
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-[12px] text-white/60">Only your own numbers. Nobody else’s name or face.</p>

      <button type="button" disabled={!blob || posting || posted} onClick={() => void postMoment()} className={`${button} mt-3 flex-none bg-[#FFE08A] text-[#20232B]`}>
        <Camera className="size-[18px]" aria-hidden="true" />
        {posted ? 'Posted to your Moments' : posting ? 'Posting…' : 'Post as a moment'}
      </button>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          disabled={!blob}
          onClick={async () => blob && setIgHelp(await shareToInstagramStory(blob, data.year, link))}
          className={`${button} bg-white text-[#20232B]`}
        >
          <CircleFadingPlus className="size-[18px]" aria-hidden="true" />
          Instagram Story
        </button>
        <button type="button" disabled={!blob} onClick={() => blob && void shareWrapped(blob, data.year, link)} aria-label="Share" className={`${button} max-w-[56px] border border-white/60 text-white`}>
          <Send className="size-[18px]" aria-hidden="true" />
        </button>
        <button type="button" disabled={!blob} onClick={() => blob && saveWrapped(blob, data.year)} aria-label="Save picture" className={`${button} max-w-[56px] border border-white/60 text-white`}>
          <Download className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
      {igHelp && (
        <p className="mt-2 rounded-[14px] bg-white/10 px-3 py-2 text-[12.5px] leading-[1.45] text-white/85">
          {igHelp === 'sheet'
            ? 'Pick Instagram, then Story. Your profile link is copied: add a Link sticker and paste it.'
            : 'Picture saved. On your phone, open Instagram → + → Story and pick it. Your link is copied for a Link sticker.'}
        </p>
      )}

      <div className="mt-auto border-t border-[#2E2F36] pt-4">
        <div className="text-[18px] font-extrabold leading-[1.15] tracking-[-0.01em]">What will you show up for in {data.year + 1}?</div>
        <Link href="/pacts/create" className="mt-3 flex h-12 items-center justify-center rounded-full bg-[#FFE08A] text-[14.5px] font-extrabold text-[#20232B]">
          Start my January pact
        </Link>
      </div>
    </div>
  )
}

export default function WrappedPage() {
  useRequireAuth()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const year = typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('year')) || undefined : undefined
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['wrapped', year ?? 'current'], queryFn: () => wrappedService.get(year), enabled: !!user, staleTime: 10 * 60 * 1000 })
  const cards = useMemo(() => (data && !data.empty ? cardsFor(data) : []), [data])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const started = useRef(Date.now())
  const card = cards[index]
  const auto = card !== 'share'

  const close = useCallback(() => {
    if (window.history.length > 1) router.back()
    else router.push('/feed')
  }, [router])
  const go = useCallback((delta: number) => {
    setIndex((i) => Math.max(0, Math.min(cards.length - 1, i + delta)))
    setElapsed(0)
    started.current = Date.now()
  }, [cards.length])

  useEffect(() => {
    if (!auto || paused || !cards.length) return
    started.current = Date.now() - elapsed
    const timer = window.setInterval(() => {
      const ms = Date.now() - started.current
      if (ms >= CARD_MS) go(1)
      else setElapsed(ms)
    }, 100)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, paused, index, cards.length, go])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, close])

  const tone = TONE_OF[card ?? 'intro']
  const link = user?.username ? shareUrl(`/u/${user.username}`) : shareOrigin()

  if (isLoading || !user) {
    return (
      <main id="main" className="flex min-h-dvh items-center justify-center bg-[#20232B]">
        <LogoSpinner size={20} />
      </main>
    )
  }
  if (isError || !data) {
    return (
      <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#20232B] px-8 text-center text-white">
        <p className="text-[15px] font-bold">Couldn’t load your year.</p>
        <button type="button" onClick={() => void refetch()} className="h-11 rounded-full bg-white px-5 font-extrabold text-[#20232B]">Try again</button>
      </main>
    )
  }
  if (data.empty) {
    return (
      <main id="main" className="flex min-h-dvh flex-col justify-center gap-4 bg-[#20232B] px-8 text-white">
        <h1 className="text-[28px] font-extrabold leading-[1.05] tracking-[-0.02em] text-white">Nothing to wrap for {data.year} yet.</h1>
        <p className="text-[14.5px] text-white/75">Your year starts with one moment. What will you show up for?</p>
        <Link href="/pacts/create" className="mt-2 flex h-12 items-center justify-center rounded-full bg-[#FFE08A] font-extrabold text-[#20232B]">Start a pact</Link>
        <button type="button" onClick={close} className="h-11 font-bold text-white/75 underline">Not now</button>
      </main>
    )
  }

  return (
    <main id="main"
      className="fixed inset-0 z-[90] flex select-none flex-col overflow-hidden px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.875rem,env(safe-area-inset-top))] transition-colors duration-300"
      style={{ background: tone.bg, color: tone.fg }}
      aria-label={`Your ${data.year}, card ${index + 1} of ${cards.length}`}
      onPointerDown={() => setPaused(true)}
      onPointerUp={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      onClick={(e) => {
        const x = e.clientX / window.innerWidth
        go(x < 0.3 ? -1 : 1)
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="flex gap-1" aria-hidden="true">
          {cards.map((c, i) => (
            <i key={c} className="block h-[3px] flex-1 overflow-hidden rounded-[2px]" style={{ background: tone.bar }}>
              <i className="block h-full" style={{ background: tone.barDone, width: i < index ? '100%' : i === index ? (auto ? `${Math.min(100, (elapsed / CARD_MS) * 100)}%` : '100%') : '0%' }} />
            </i>
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[12.5px] font-bold opacity-75">Your {data.year}</span>
          <button
            type="button"
            aria-label="Close"
            onClick={(e) => {
              e.stopPropagation()
              close()
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="-mr-3 flex size-11 items-center justify-center"
          >
            <X className="size-5" strokeWidth={2.4} />
          </button>
        </div>
        <div key={card} className="wrapped-enter flex flex-1 flex-col">
          {card === 'intro' && <IntroCard data={data} />}
          {card === 'days' && <DaysCard data={data} />}
          {card === 'pacts' && <PactsCard data={data} />}
          {card === 'streak' && <StreakCard data={data} />}
          {card === 'people' && <PeopleCard data={data} />}
          {card === 'share' && <ShareCard data={data} link={link} />}
        </div>
        {card !== 'share' && <p className="mt-3 text-right text-[12.5px] opacity-60">Tap to continue</p>}
      </div>
      <style>{`
        .wrapped-enter { animation: wrapped-in 380ms cubic-bezier(.2,.8,.2,1) both }
        @keyframes wrapped-in { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
        .wrapped-draw { stroke-dashoffset: 400; animation: wrapped-draw 1.1s ease-out .2s forwards }
        @keyframes wrapped-draw { to { stroke-dashoffset: 0 } }
        @media (prefers-reduced-motion: reduce) { .wrapped-enter, .wrapped-draw { animation: none; stroke-dashoffset: 0 } }
      `}</style>
    </main>
  )
}
