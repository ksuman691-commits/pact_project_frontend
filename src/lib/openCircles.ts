import { PUBLIC_API_URL } from '@/lib/publicProfile';

/** An open circle run by CirclePact, as the home page shows it. */
export interface OpenCircle {
  id: number;
  name: string;
  emoji: string | null;
  members: number;
}

/**
 * The open circles run by CirclePact (the launch circles), for the home page: real
 * circles anyone can join, not made-up numbers. Read on the server and cached for
 * 10 minutes; an empty list when the API is asleep or there are none yet, and the
 * home page then leaves the section out.
 */
export async function fetchOpenCircles(): Promise<OpenCircle[]> {
  try {
    const response = await fetch(`${PUBLIC_API_URL}/api/circles/public?limit=100`, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return [];
    const rows = (await response.json()) as {
      id: number;
      name: string;
      icon_emoji?: string | null;
      member_count?: number;
      is_official?: boolean;
    }[];
    return rows
      .filter((c) => c.is_official)
      .map((c) => ({ id: c.id, name: c.name, emoji: c.icon_emoji ?? null, members: c.member_count ?? 0 }))
      .sort((a, b) => b.members - a.members)
      .slice(0, 8);
  } catch {
    return [];
  }
}
