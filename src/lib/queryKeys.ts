/**
 * Query Keys Factory
 * Centralized query key management for React Query
 * Follows the recommended pattern from React Query docs
 */

export const queryKeys = {
  // Auth
  auth: {
    all: ['auth'],
    profile: () => [...queryKeys.auth.all, 'profile'],
    verify: () => [...queryKeys.auth.all, 'verify'],
  },

  // Users
  users: {
    all: ['users'],
    lists: () => [...queryKeys.users.all, 'list'],
    list: (filters?: any) => [...queryKeys.users.lists(), filters],
    details: () => [...queryKeys.users.all, 'detail'],
    detail: (id: number) => [...queryKeys.users.details(), id],
    detailByUsername: (username: string) => [...queryKeys.users.details(), username],
    stats: (userId: number) => [...queryKeys.users.detail(userId), 'stats'],
    followers: (userId: number) => [...queryKeys.users.detail(userId), 'followers'],
    following: (userId: number) => [...queryKeys.users.detail(userId), 'following'],
    relationship: (userId: number) => [...queryKeys.users.detail(userId), 'relationship'],
    circles: (userId: number) => [...queryKeys.users.detail(userId), 'circles'],
    analytics: (userId: number) => [...queryKeys.users.detail(userId), 'analytics'],
    search: (query: string) => [...queryKeys.users.all, 'search', query],
  },

  // Pacts
  pacts: {
    all: ['pacts'],
    lists: () => [...queryKeys.pacts.all, 'list'],
    list: (filters?: any) => [...queryKeys.pacts.lists(), filters],
    details: () => [...queryKeys.pacts.all, 'detail'],
    detail: (id: number) => [...queryKeys.pacts.details(), id],
    byUser: (userId: number) => [...queryKeys.pacts.all, 'user', userId],
    byCircle: (circleId: number) => [...queryKeys.pacts.all, 'circle', circleId],
    public: () => [...queryKeys.pacts.all, 'public'],
    active: () => [...queryKeys.pacts.all, 'active'],
    today: () => [...queryKeys.pacts.all, 'today'],
    search: (query: string) => [...queryKeys.pacts.all, 'search', query],
    proofHistory: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'proof-history'],
    analytics: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'analytics'],
    likes: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'likes'],
    comments: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'comments'],
    shares: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'shares'],
    matches: (pactId: number) => [...queryKeys.pacts.detail(pactId), 'matches'],
  },

  // Circles
  circles: {
    all: ['circles'],
    lists: () => [...queryKeys.circles.all, 'list'],
    list: (filters?: any) => [...queryKeys.circles.lists(), filters],
    details: () => [...queryKeys.circles.all, 'detail'],
    detail: (id: number) => [...queryKeys.circles.details(), id],
    public: () => [...queryKeys.circles.all, 'public'],
    members: (circleId: number) => [...queryKeys.circles.detail(circleId), 'members'],
    invites: (circleId: number) => [...queryKeys.circles.detail(circleId), 'invites'],
    pacts: (circleId: number) => [...queryKeys.circles.detail(circleId), 'pacts'],
    search: (query: string) => [...queryKeys.circles.all, 'search', query],
    analytics: (circleId: number) => [...queryKeys.circles.detail(circleId), 'analytics'],
  },

  // Verifications
  verifications: {
    all: ['verifications'],
    byPact: (pactId: number) => [...queryKeys.verifications.all, 'pact', pactId],
    byUser: (userId: number) => [...queryKeys.verifications.all, 'user', userId],
    stats: (pactId: number) => [...queryKeys.verifications.byPact(pactId), 'stats'],
  },

  // Feed
  feed: {
    all: ['feed'],
    personalized: (category?: string, paidOnly = false) => [...queryKeys.feed.all, 'personalized', category || 'all', paidOnly ? 'paid' : 'everything'],
    trending: () => [...queryKeys.feed.all, 'trending'],
    discover: () => [...queryKeys.feed.all, 'discover'],
    following: () => [...queryKeys.feed.all, 'following'],
    suggestions: () => [...queryKeys.feed.all, 'suggestions'],
    categoryMatches: (category: string) => [...queryKeys.feed.all, 'category-matches', category],
  },

  // Notifications
  notifications: {
    all: ['notifications'],
    list: () => [...queryKeys.notifications.all, 'list'],
    unreadCount: () => [...queryKeys.notifications.all, 'unread-count'],
  },

  // Follows
  follows: {
    all: ['follows'],
    pending: () => [...queryKeys.follows.all, 'pending'],
    followers: (userId: number) => [...queryKeys.follows.all, 'followers', userId],
    following: (userId: number) => [...queryKeys.follows.all, 'following', userId],
    state: (userId: number) => [...queryKeys.follows.all, 'state', userId],
  },

  // Shorts (Video feed)
  shorts: {
    all: ['shorts'],
    feed: () => [...queryKeys.shorts.all, 'feed'],
    detail: (id: number) => [...queryKeys.shorts.all, 'detail', id],
  },

  curated: {
    all: ['curated-content'],
    discover: (filters?: any) => [...queryKeys.curated.all, 'discover', filters],
    review: (status = 'draft') => [...queryKeys.curated.all, 'review', status],
  },

  // Dares
  dares: {
    all: ['dares'],
    lists: () => [...queryKeys.dares.all, 'list'],
    list: (filters?: any) => [...queryKeys.dares.lists(), filters],
    feed: () => [...queryKeys.dares.all, 'feed'],
    mine: () => [...queryKeys.dares.all, 'mine'],
    today: () => [...queryKeys.dares.all, 'today'] as const,
    open: () => [...queryKeys.dares.all, 'open'] as const,
    openHome: () => [...queryKeys.dares.all, 'open-home'] as const,
    /** Who's in a dare to everyone; `peopleAll` covers every one of them. */
    peopleAll: () => [...queryKeys.dares.all, 'people'] as const,
    people: (openDareId: number) => [...queryKeys.dares.all, 'people', openDareId] as const,
    details: () => [...queryKeys.dares.all, 'detail'],
    detail: (id: number) => [...queryKeys.dares.details(), id],
    /** What the two people in it say to each other. */
    talk: (dareId: number) => [...queryKeys.dares.detail(dareId), 'talk'] as const,
    recipients: (dareId: number) => [...queryKeys.dares.detail(dareId), 'recipients'],
    stats: (dareId: number) => [...queryKeys.dares.detail(dareId), 'stats'],
    verification: (dareId: number) => [...queryKeys.dares.detail(dareId), 'verification'],
    public: () => [...queryKeys.dares.all, 'public'],
    active: () => [...queryKeys.dares.all, 'active'],
    search: (query: string) => [...queryKeys.dares.all, 'search', query],
  },
};
