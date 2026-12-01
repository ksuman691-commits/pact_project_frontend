'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import PactChatScreen from '@/components/chat/PactChatScreen'
import { useRequireAuth } from '@/hooks/useRequireAuth'

function ChatPageInner() {
  const params = useParams<{ id: string }>()
  const search = useSearchParams()
  const { user, isInitialized } = useRequireAuth()
  const room = search.get('room') === 'watchers' ? 'watchers' : 'members'
  if (!isInitialized || !user) return null
  return <PactChatScreen pactId={Number(params?.id)} room={room} />
}

export default function PactChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatPageInner />
    </Suspense>
  )
}
