'use client'

import { useQuery } from '@tanstack/react-query'
import { chatService, type ChatRoom } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import { retryBackoff, retryTransient } from '@/lib/transient'

/** Every pact chat you can read, newest first (ended ones last). New messages also arrive over the notification stream. */
export function useMyChats() {
  const { user } = useAuthStore()
  return useQuery({
    queryKey: ['my-chats', user?.id],
    queryFn: () => chatService.mine(),
    enabled: !!user?.id,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    retry: retryTransient(3),
    retryDelay: retryBackoff,
  })
}

export function usePactChat(pactId: number, room: ChatRoom) {
  const { user } = useAuthStore()
  return useQuery({
    queryKey: ['pact-chat', pactId, room],
    queryFn: () => chatService.get(pactId, room),
    enabled: !!user?.id && Number.isFinite(pactId),
    staleTime: 5 * 1000,
    refetchInterval: 30 * 1000,
    retry: (count, error: any) => (error?.response?.status === 403 || error?.response?.status === 404 ? false : count < 3),
    retryDelay: retryBackoff,
  })
}
