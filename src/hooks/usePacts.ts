import { useQuery } from '@tanstack/react-query';
import { pactService } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';
import { isTransientError } from '@/lib/transient';


export function usePact(id: number) {
  return useQuery({
    queryKey: queryKeys.pacts.detail(id),
    queryFn: () => pactService.getById(id),
    enabled: !!id,
    staleTime: 1000 * 60 * 5,
    // A sleeping server answers 429/5xx (or nothing) for up to a minute while it starts:
    // keep trying through that (about 80 s with the 8 s cap). A real answer such as
    // 403 or 404 (not allowed, taken down, gone) is shown at once.
    retry: (count, error: any) => isTransientError(error) && count < 12,
  });
}

export function usePactProofs(pactId: number, limit = 20) {
  return useQuery({
    queryKey: [...queryKeys.pacts.proofHistory(pactId), limit],
    queryFn: () => pactService.listProofs(pactId, limit),
    enabled: !!pactId,
    staleTime: 1000 * 60 * 2,
  });
}

/** The server's most per request, and a ceiling so one enormous pact can't stall a phone. */
const PAGE = 100;
const MOST = 1000;

/**
 * The moments before the newest `first` ones, for a long pact: someone who joins late sees it from
 * Day 1, like everyone else. Loaded after the page has opened, so opening stays quick.
 */
export function useEarlierPactProofs(pactId: number, first: number, total: number) {
  return useQuery({
    queryKey: [...queryKeys.pacts.proofHistory(pactId), 'earlier'],
    queryFn: async () => {
      const earlier: any[] = [];
      for (let skip = first; skip < Math.min(total, MOST); skip += PAGE) {
        const page = await pactService.listProofs(pactId, PAGE, skip);
        earlier.push(...page.data);
        if (page.data.length < PAGE) break;
      }
      return earlier;
    },
    enabled: !!pactId && total > first,
    staleTime: 1000 * 60 * 2,
  });
}

