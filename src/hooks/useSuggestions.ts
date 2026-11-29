'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { suggestionService, type SuggestedPact } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import { retryBackoff, retryTransient } from '@/lib/transient'

/** "Suggested for you": pacts to join, each with its why line. Rule zero is enforced on the server. */
export function useSuggestions(surface: 'home' | 'similar' = 'home', pactId?: number, limit = 8) {
  const { user } = useAuthStore()
  return useQuery<SuggestedPact[]>({
    queryKey: ['suggestions', surface, pactId ?? null, user?.id],
    queryFn: () => suggestionService.list(surface, { pactId, limit }),
    enabled: !!user?.id && (surface === 'home' || pactId != null),
    staleTime: 5 * 60 * 1000,
    retry: retryTransient(2),
    retryDelay: retryBackoff,
  })
}

/** "Not for me": the card goes at once; the server turns that creator down for 30 days. */
export function useHideSuggestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (pactId: number) => suggestionService.event(pactId, 'hide'),
    onMutate: (pactId: number) => {
      queryClient.setQueriesData<SuggestedPact[]>({ queryKey: ['suggestions'] }, (old) =>
        Array.isArray(old) ? old.filter((item) => Number(item.pact?.id) !== pactId) : old,
      )
    },
  })
}

export function useTopicPacts(topic: string) {
  return useQuery({
    queryKey: ['topic-pacts', topic],
    queryFn: () => suggestionService.topicPacts(topic),
    enabled: topic.length > 0,
    staleTime: 2 * 60 * 1000,
    retry: retryTransient(3),
    retryDelay: retryBackoff,
  })
}

export function useSuggestionsProfile() {
  const { user } = useAuthStore()
  return useQuery({
    queryKey: ['suggestions-profile', user?.id],
    queryFn: () => suggestionService.getProfile(),
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000,
  })
}
