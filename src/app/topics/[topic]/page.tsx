'use client'

import { useParams } from 'next/navigation'
import DetailPageHeader from '@/components/DetailPageHeader'
import FeedPactCard from '@/components/FeedPactCard'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useTopicPacts } from '@/hooks/useSuggestions'
import { cleanTopic } from '@/lib/topics'

/** Everyone doing #topic: Everyone pacts only, best first (rule zero: topic pages are public only). */
export default function TopicPage() {
  const params = useParams<{ topic: string }>()
  const raw = decodeURIComponent(String(params?.topic || ''))
  const topic = cleanTopic(raw) || ''
  const { user, isInitialized } = useRequireAuth()
  const query = useTopicPacts(isInitialized && user ? topic : '')
  const items = query.data?.items || []
  const total = query.data?.total || 0

  return (
    <div className="min-h-screen bg-[var(--paper)] pb-28">
      <DetailPageHeader title={`#${topic || raw}`} fallbackHref="/feed" />
      <div className="mx-auto max-w-md px-4">
        <p className="mb-3 text-[13px] font-semibold text-[var(--muted)]">
          {query.isLoading
            ? 'Finding people doing this…'
            : total > 0
              ? `${total} ${total === 1 ? 'pact' : 'pacts'} going now. Join one, or start your own with #${topic}.`
              : `No public pacts on #${topic} right now. Start one and be the first.`}
        </p>
        <div className="-mx-4 flex flex-col gap-4 sm:mx-0">
          {items.map((pact: any) => (
            <FeedPactCard key={pact.id} pact={pact} fit />
          ))}
        </div>
      </div>
    </div>
  )
}
