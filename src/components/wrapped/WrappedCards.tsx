'use client'

import Avatar from '@/components/Avatar'
import { KIND_LABEL, shortDate, type Wrapped, type WrappedPact } from '@/lib/wrapped'

/** The six cards of Wrapped, as in the mockups (https://claude.ai/artifact/HJUKwztF7hVGE3xnY5aFG1). */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export type CardTone = { bg: string; fg: string; bar: string; barDone: string }

export const TONES: CardTone[] = [
  { bg: '#20232B', fg: '#FFFFFF', bar: '#4A4B52', barDone: '#FFFFFF' },
  { bg: '#243B70', fg: '#FFFFFF', bar: 'rgba(255,255,255,0.3)', barDone: '#FFFFFF' },
  { bg: '#FFFFFF', fg: '#20232B', bar: '#E3E6EB', barDone: '#20232B' },
  { bg: '#E5363B', fg: '#FFFFFF', bar: 'rgba(255,255,255,0.35)', barDone: '#FFFFFF' },
  { bg: '#FFE08A', fg: '#20232B', bar: 'rgba(23,24,29,0.25)', barDone: '#20232B' },
  { bg: '#20232B', fg: '#FFFFFF', bar: '#4A4B52', barDone: '#FFFFFF' },
]

const sub = (color: string) => ({ color })

export function IntroCard({ data }: { data: Wrapped }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" stroke="#2E2F36" strokeWidth="12" />
        <circle cx="60" cy="60" r="50" fill="none" stroke="#E5363B" strokeWidth="12" strokeLinecap="round" strokeDasharray="230 400" transform="rotate(-90 60 60)" className="wrapped-draw" />
        <circle cx="60" cy="60" r="30" fill="none" stroke="#FFE08A" strokeWidth="10" strokeLinecap="round" strokeDasharray="120 300" transform="rotate(30 60 60)" className="wrapped-draw" />
      </svg>
      <h1 style={{ color: 'inherit' }} className="text-[36px] font-extrabold leading-[1.02] tracking-[-0.0225em]">
        {data.name ? `${data.name}, this was your ${data.year}.` : `This was your ${data.year}.`}
      </h1>
      <p className="text-[16px] leading-[1.4]" style={sub('#C9C8CF')}>
        Every day you showed up. Every day you didn’t. And every time you came back.
      </p>
      {data.first_moment && (
        <p className="text-[12.5px]" style={sub('#8A8C93')}>
          Since {shortDate(data.first_moment)} · your first moment
        </p>
      )}
    </div>
  )
}

export function DaysCard({ data }: { data: Wrapped }) {
  const cal = data.calendar || ''
  const months: { name: string; days: string }[] = []
  let i = 0
  for (let m = 0; m < 12; m++) {
    const length = new Date(data.year, m + 1, 0).getDate()
    months.push({ name: MONTHS[m], days: cal.slice(i, i + length) })
    i += length
  }
  const firstDay = data.first_moment ? new Date(`${data.first_moment}T00:00:00`) : null
  const since = firstDay ? Math.max(1, Math.round((new Date(data.year, 11, 31).getTime() - firstDay.getTime()) / 86_400_000) + 1) : null
  const share = since && data.days_shown_up ? Math.round((data.days_shown_up / since) * 100) : null
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-6 text-[13.5px] font-bold" style={sub('#C9D3F5')}>You showed up on</div>
      <div className="mt-1 text-[92px] font-extrabold leading-[0.95] tracking-[-0.03em]">{data.days_shown_up}</div>
      <div className="text-[25px] font-extrabold tracking-[-0.015em]">{data.days_shown_up === 1 ? 'day this year' : 'days this year'}</div>
      <p className="mt-2 text-[13.5px] leading-[1.4]" style={sub('#C9D3F5')}>
        {data.rest_days ? `Plus ${data.rest_days} rest ${data.rest_days === 1 ? 'day' : 'days'}. ` : ''}
        {share ? `That’s ${share}% of the days since your first moment.` : ''}
      </p>
      <div className="mt-5 flex flex-col gap-[5px]" role="img" aria-label="One square per day of the year">
        {months.map((month) => (
          <div key={month.name} className="flex items-center gap-1.5">
            <span className="w-[26px] text-[10.5px] font-bold" style={sub('#C9D3F5')}>{month.name}</span>
            <div className="flex flex-1 gap-[2px]">
              {Array.from(month.days).map((c, d) => (
                <i key={d} className="block h-[13px] flex-1 rounded-[2px]" style={{ background: c === 'p' ? '#FFE08A' : c === 'r' ? '#8FA2DF' : c === 'm' ? 'rgba(255,255,255,0.12)' : '#2C4BA8' }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap gap-3.5 pt-4 text-[12.5px]" style={sub('#C9D3F5')}>
        <Legend color="#FFE08A" label="Showed up" />
        <Legend color="#8FA2DF" label="Rest day" />
        <Legend color="rgba(255,255,255,0.12)" label="Missed" />
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className="block size-2.5 rounded-[2px]" style={{ background: color }} />
      {label}
    </span>
  )
}

function verdictLabel(p: WrappedPact) {
  if (p.verdict === 'kept') return 'Kept'
  if (p.verdict === 'going') return 'Still going'
  return `${p.posted} of ${p.days} days`
}

export function PactsCard({ data }: { data: Wrapped }) {
  const pacts = data.pacts
  if (!pacts) return null
  const audience = (a: string) => (a === 'public' ? 'Everyone' : a === 'private' ? 'Followers' : 'A circle')
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-6 text-[13.5px] font-bold" style={sub('#5F6572')}>This year you were in</div>
      <h2 style={{ color: 'inherit' }} className="mt-0.5 text-[34px] font-extrabold leading-[1.02] tracking-[-0.02em]">
        {pacts.total} {pacts.total === 1 ? 'pact' : 'pacts'}.
        <br />
        You kept {pacts.kept}.
      </h2>
      <p className="mt-2.5 text-[13.5px] leading-[1.4]" style={sub('#5F6572')}>
        {pacts.started} you started{pacts.joined ? `, ${pacts.joined} you did with someone else` : ''}. Kept means 75% of the days, rest days included.
      </p>
      <div className="mt-5 flex flex-col gap-2.5 overflow-hidden">
        {pacts.items.map((p) => (
          <div key={p.id} className="rounded-[18px] border border-[#CDD1D8] bg-[#FFFFFF] px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <b className="truncate text-[14px]">{p.title}</b>
              <span className="shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-extrabold" style={p.verdict === 'kept' ? { background: '#20232B', color: '#fff' } : { background: '#ECEEF2', color: '#5F6572' }}>
                {verdictLabel(p)}
              </span>
            </div>
            <div className="mt-0.5 text-[12.5px]" style={sub('#5F6572')}>
              {p.days} days · {shortDate(p.start)} – {shortDate(p.end)} · {p.joined ? 'joined' : audience(p.audience)}
            </div>
            <div className="mt-2 flex flex-wrap gap-[3px]" aria-hidden="true">
              {Array.from(p.dots).map((c, i) => (
                <i
                  key={i}
                  className="block size-[7px] rounded-full"
                  style={c === 'p' ? { background: '#E5363B' } : c === 'r' ? { background: '#FFE08A' } : c === 'f' ? { border: '0.5px dashed #CDD1D8' } : { border: '0.5px solid #9CA2AD' }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function StreakCard({ data }: { data: Wrapped }) {
  const streak = data.streak
  const comeback = data.comeback
  return (
    <div className="flex flex-1 flex-col">
      {streak && (
        <>
          <div className="mt-6 text-[13.5px] font-bold" style={sub('#FFE1DF')}>Your longest streak</div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="text-[85px] font-extrabold leading-[0.95] tracking-[-0.03em]">{streak.days}</span>
            <span className="text-[22px] font-extrabold tracking-[-0.01em]">{streak.days === 1 ? 'day' : 'days in a row'}</span>
          </div>
          <p className="mt-1.5 text-[13.5px]" style={sub('#FFE1DF')}>
            {shortDate(streak.from)} – {shortDate(streak.to)}
            {streak.pact_title ? `, during “${streak.pact_title}”.` : '.'}
          </p>
          <div className="mt-3.5 flex gap-1" aria-hidden="true">
            {Array.from({ length: Math.min(streak.days, 30) }).map((_, i) => (
              <i key={i} className="block h-[22px] flex-1 rounded-[5px] bg-white" />
            ))}
          </div>
        </>
      )}
      <div className="mt-10 rounded-[24px] bg-[#20232B] p-[18px] text-white">
        <div className="text-[12px] font-bold uppercase tracking-[0.14em]" style={sub('#FFE08A')}>
          {comeback ? 'Best comeback' : 'Every day counted'}
        </div>
        {comeback ? (
          <>
            <div className="mt-2 text-[22px] font-extrabold leading-[1.12] tracking-[-0.0125em]">
              You missed {comeback.missed} days in {comeback.month}. Then you came back for {comeback.came_back_for}.
            </div>
            <p className="mt-3 text-[13px] leading-[1.4]" style={sub('#C9C8CF')}>
              Coming back is the hard part.{comeback.comebacks > 1 ? ` You did it ${comeback.comebacks} times this year.` : ''}
            </p>
          </>
        ) : (
          <div className="mt-2 text-[20px] font-extrabold leading-[1.15] tracking-[-0.01em]">No long breaks this year. You kept coming back.</div>
        )}
      </div>
      <p className="mt-auto pt-4 text-[12.5px]" style={sub('#FFE1DF')}>A streak counts any day with a moment in any pact. Rest days don’t break it.</p>
    </div>
  )
}

export function PeopleCard({ data }: { data: Wrapped }) {
  const people = data.people || []
  const hours = data.hours
  const max = hours ? Math.max(...hours.by_hour, 1) : 1
  return (
    <div className="flex flex-1 flex-col">
      {people.length > 0 && (
        <>
          <div className="mt-6 text-[13.5px] font-bold" style={sub('#4A3F12')}>You didn’t do it alone</div>
          <h2 style={{ color: 'inherit' }} className="mt-0.5 text-[31px] font-extrabold leading-[1.04] tracking-[-0.02em]">Who showed up with you</h2>
          <div className="mt-5 flex flex-col gap-2.5">
            {people.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-[18px] bg-[#20232B] px-3.5 py-3 text-white">
                <span className="shrink-0 rounded-full" style={{ boxShadow: '0 0 0 2.5px #FFE08A' }}>
                  <Avatar name={p.name} avatarUrl={p.avatar_url} onFire={p.on_fire} size={44} />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="text-[14.5px]">{p.name}</b>
                  <div className="truncate text-[12.5px]" style={sub('#C9C8CF')}>{p.pact_title}</div>
                </div>
                <span className="text-[19px] font-extrabold" style={sub('#FFE08A')}>{p.days}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[12.5px]" style={sub('#4A3F12')}>Days you both posted, in pacts you were both in.</p>
        </>
      )}
      {hours && (
        <div className={`${people.length ? 'mt-6' : 'mt-10'} rounded-[22px] bg-[#FFF3C2] p-4`}>
          <div className="text-[12.5px] font-bold" style={sub('#4A3F12')}>When you show up</div>
          <div className="mt-1 text-[20px] font-extrabold tracking-[-0.01em]">
            {KIND_LABEL[hours.kind]}. {hours.share}% {hours.phrase}.
          </div>
          <div className="mt-3 flex h-[54px] items-end gap-[3px]" aria-hidden="true">
            {hours.by_hour.map((n, h) => (
              <i key={h} className="block flex-1 rounded-t-[3px]" style={{ height: `${Math.max(3, (n / max) * 54)}px`, background: n === max ? '#E5363B' : '#20232B' }} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px]" style={sub('#4A3F12')}>
            <span>12 am</span>
            <span>6 am</span>
            <span>12 pm</span>
            <span>6 pm</span>
            <span>11 pm</span>
          </div>
        </div>
      )}
    </div>
  )
}

/** Which cards this person gets: card 5 only when there's someone or a time to show. */
export function cardsFor(data: Wrapped): string[] {
  const cards = ['intro', 'days']
  if (data.pacts && data.pacts.total > 0) cards.push('pacts')
  if (data.streak || data.comeback) cards.push('streak')
  if ((data.people && data.people.length > 0) || data.hours) cards.push('people')
  cards.push('share')
  return cards
}

export const TONE_OF: Record<string, CardTone> = {
  intro: TONES[0],
  days: TONES[1],
  pacts: TONES[2],
  streak: TONES[3],
  people: TONES[4],
  share: TONES[5],
}
