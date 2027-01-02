import type { DareTalkMessage, DareTalkPage, OpenDareWall } from '@/types';
import axios, { AxiosInstance, AxiosRequestHeaders, InternalAxiosRequestConfig } from 'axios';

/** An open circle from /api/circles/discover. */
export type DiscoverCircle = {
  id: number;
  name: string;
  description: string;
  icon_emoji: string | null;
  photo_url: string | null;
  member_count: number;
  is_official: boolean;
  is_member: boolean;
  members_preview: { user_id: number; name: string; avatar_url?: string | null; on_fire?: boolean | null }[];
  people_you_know: { user_id: number; name: string; username?: string | null; avatar_url?: string | null; on_fire?: boolean | null }[];
  people_you_know_count: number;
  active_this_week: number;
  live_pact_count?: number | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://pact-project-backend-v2.onrender.com';

/**
 * With NEXT_PUBLIC_SAME_ORIGIN_API=1 the app calls the API on its own address
 * (/api/*, which Vercel forwards to the backend; vercel.json). The backend then
 * keeps the session in HttpOnly cookies that scripts on the page can't read,
 * instead of handing tokens to localStorage (security audit M1). Without it the
 * app talks to the backend directly with tokens, as before.
 */
export const SAME_ORIGIN_API = process.env.NEXT_PUBLIC_SAME_ORIGIN_API === '1';
const API_BASE = SAME_ORIGIN_API ? '' : API_URL;

// Set while the session lives in cookies: the app knows someone is signed in
// without being able to see the session itself.
const COOKIE_SESSION_KEY = 'cp:session';
const COOKIE_SESSION = 'cookie';

let token: string | null = null;
let refreshToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

if (typeof window !== 'undefined') {
  token = localStorage.getItem('access_token');
  refreshToken = localStorage.getItem('refresh_token');
}

const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// X-CP-Request: the backend accepts a change made with the session cookie only
// when this header is present, and another website can't add it.
const refreshClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    ...(SAME_ORIGIN_API ? { 'X-CP-Request': '1' } : {}),
  },
});

const mapUser = (raw: any) => ({
  id: raw?.id ?? raw?.user_id,
  user_uuid: raw?.user_uuid,
  username: raw?.username,
  email: raw?.email,
  full_name: raw?.full_name,
  reputation_score: Number(raw?.reputation_score ?? 0),
  is_active: raw?.is_active ?? true,
  created_at: raw?.created_at ?? new Date().toISOString(),
  avatar_url: raw?.avatar_url ?? null,
  on_fire: raw?.on_fire === true,
  bio: raw?.bio ?? null,
  is_staff: raw?.is_staff ?? false,
  date_of_birth: raw?.date_of_birth ?? null,
  needs_consent: raw?.needs_consent === true,
});

const formatTimeRemaining = (endDateRaw: string | undefined) => {
  if (!endDateRaw) return null;

  const endDate = new Date(endDateRaw);
  if (Number.isNaN(endDate.getTime())) return null;

  const diffMs = endDate.getTime() - Date.now();
  if (diffMs <= 0) return 'Ended';

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (days < 1) return 'Ends today';
  if (days <= 6) return `${days} day${days === 1 ? '' : 's'} left`;
  if (days < 30) return `${Math.round(days / 7)} week${Math.round(days / 7) === 1 ? '' : 's'} left`;
  return `${Math.round(days / 30)} month${Math.round(days / 30) === 1 ? '' : 's'} left`;
};

const calculateCurrentDay = (startDateRaw: string | undefined, durationDaysRaw: number | undefined) => {
  if (!startDateRaw || !durationDaysRaw) return undefined;

  const startDate = new Date(startDateRaw);
  if (Number.isNaN(startDate.getTime())) return undefined;

  const elapsedDays = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.min(Math.max(elapsedDays, 1), Math.max(durationDaysRaw, 1));
};

export const mapCircle = (raw: any) => ({
  ...raw,
  name: raw?.name,
  is_public: (raw?.visibility ?? 'public') === 'public',
  memberCount: raw?.member_count ?? 0,
  visibility: raw?.visibility ?? 'public',
});

const mapSupporter = (raw: any) => ({
  id: raw?.id,
  username: raw?.username,
  avatar_url: raw?.avatar_url ?? null,
});

const mapProof = (raw: any) => ({
  ...raw,
  proof_url: raw?.proof_url ?? raw?.file_url ?? null,
  file_url: raw?.file_url ?? raw?.proof_url ?? null,
  uploaded_at: raw?.uploaded_at ?? raw?.created_at ?? null,
});

export const normalizeListResponse = <T,>(response: any, mapper: (item: any) => T = (item) => item): any => {
  const payload = response.data;
  const rows = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
  const pagination = payload?.pagination ?? { skip: 0, limit: rows.length, total: rows.length };

  return {
    ...response,
    data: rows.map(mapper),
    pagination,
  };
};

export const mapPact = (raw: any) => ({
  ...raw,
  title: raw?.title,
  circle_name: raw?.circle_name,
  pact_uuid: raw?.pact_uuid ?? String(raw?.id ?? ''),
  is_public: raw?.visibility === 'public',
  verification_type: raw?.verification_method,
  deadline: raw?.end_date,
  creator: raw?.creator_username ?? raw?.creator?.username ?? 'unknown',
  avatar: raw?.creator_username?.charAt(0)?.toUpperCase?.() ?? raw?.creator?.username?.charAt(0)?.toUpperCase?.() ?? '🔥',
  creatorAvatarUrl: raw?.creator_avatar_url ?? raw?.creator?.avatar_url ?? null,
  circle: raw?.circle_name ?? raw?.circle?.name ?? null,
  circleEmoji: raw?.circle_icon_emoji ?? null,
  daysTotal: Number(raw?.duration_days ?? 0) || undefined,
  daysCurrent: raw?.current_day ?? calculateCurrentDay(raw?.start_date, Number(raw?.duration_days ?? 0) || undefined),
  timeRemaining: formatTimeRemaining(raw?.end_date),
  believers: raw?.support_count ?? raw?.believers ?? 0,
  doubters: raw?.doubters ?? 0,
  support_count: raw?.support_count ?? raw?.believers ?? 0,
  recent_supporters: Array.isArray(raw?.recent_supporters) ? raw.recent_supporters.map(mapSupporter) : [],
  report_count: Number(raw?.report_count ?? 0),
  is_reported_by_me: Boolean(raw?.is_reported_by_me),
  is_joined_by_me: Boolean(raw?.is_joined_by_me),
  can_join: Boolean(raw?.can_join),
  proof_url: raw?.proof_url ?? null,
  proof_type: raw?.proof_type ?? null,
  latest_proof_caption: raw?.latest_proof_caption ?? null,
  latest_proof_upload_date: raw?.latest_proof_upload_date ?? null,
  comment_count: Number(raw?.comment_count ?? 0),
});

// Add Bearer token to all requests and keep the token in sync with localStorage
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('access_token');
    if (storedToken) {
      token = storedToken;
    }
  }

  if (token || SAME_ORIGIN_API) {
    const headers = config.headers as AxiosRequestHeaders | undefined;
    config.headers = {
      ...(headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(SAME_ORIGIN_API ? { 'X-CP-Request': '1' } : {}),
    } as AxiosRequestHeaders;
  }

  return config;
});

// Clear stale auth state when the backend rejects the token
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const response = error.response;
    const originalRequest = error.config || {};
    const requestUrl: string = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/api/auth/google') ||
      requestUrl.includes('/api/auth/refresh');

    if (response && response.status === 401 && !isAuthEndpoint && !originalRequest._retry) {
      originalRequest._retry = true;

      let newAccessToken: string | null;
      try {
        newAccessToken = await refreshAccessTokenSilently();
      } catch (refreshError: any) {
        // Couldn't reach the server to refresh: report it as a hiccup (retried), not a sign-out.
        if (refreshError && typeof refreshError === 'object') refreshError.cpTransient = true;
        return Promise.reject(refreshError);
      }
      if (newAccessToken === COOKIE_SESSION) {
        // The new session is in the cookie the browser now holds.
        return api.request(originalRequest);
      }
      if (newAccessToken) {
        const headers = originalRequest.headers as AxiosRequestHeaders | undefined;
        originalRequest.headers = {
          ...(headers ?? {}),
          Authorization: `Bearer ${newAccessToken}`,
        } as AxiosRequestHeaders;
        return api.request(originalRequest);
      }

      clearToken();
      // Guard against a reload loop: if some component fires an
      // authenticated request while already sitting on /auth/login (e.g.
      // before the session has hydrated), a hard redirect here would
      // reload the page, remount that component, and 401 again forever.
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth/login')) {
        window.location.href = '/auth/login';
      }
    }
    // The team paused this part of the app from the console. Turn the detail into
    // the friendly note so every screen's usual error toast shows it, and let the
    // app refresh what's paused so buttons swap for the note.
    const detail = response?.data?.detail;
    if (response?.status === 503 && detail && typeof detail === 'object' && detail.code === 'feature_paused') {
      response.data.detail = detail.message || 'This is paused for a bit. Please try again later.';
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('cp:feature-paused'));
    }
    // Too many tries in a short time (the server's rate limits): show its plain message.
    if (response?.status === 429 && detail && typeof detail === 'object' && detail.code === 'rate_limited') {
      response.data.detail = detail.message || 'Too many tries. Please wait a little and try again.';
    }
    return Promise.reject(error);
  }
);

export const setToken = (newToken: string) => {
  token = newToken;
  if (typeof window !== 'undefined') {
    localStorage.setItem('access_token', newToken);
  }
};

export const setRefreshToken = (newRefreshToken: string) => {
  refreshToken = newRefreshToken;
  if (typeof window !== 'undefined') {
    localStorage.setItem('refresh_token', newRefreshToken);
  }
};

export const setAuthTokens = (newToken: string, newRefreshToken?: string | null) => {
  setToken(newToken);
  if (newRefreshToken) {
    setRefreshToken(newRefreshToken);
  }
};

export const getRefreshToken = () => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('refresh_token');
    if (stored) refreshToken = stored;
  }
  return refreshToken;
};

export const clearToken = () => {
  token = null;
  refreshToken = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem(COOKIE_SESSION_KEY);
    localStorage.removeItem(PROFILE_CACHE_KEY);
  }
};

const isCookieSession = () => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(COOKIE_SESSION_KEY) === COOKIE_SESSION;
  } catch {
    return false;
  }
};

/** The session now lives in HttpOnly cookies: drop any tokens this browser still kept. */
const markCookieSession = () => {
  token = null;
  refreshToken = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.setItem(COOKIE_SESSION_KEY, COOKIE_SESSION);
  }
};

/** Someone may be signed in on this browser (tokens or a cookie session). */
export const hasSession = () => {
  if (typeof window === 'undefined') return false;
  try {
    return !!localStorage.getItem('access_token') || !!localStorage.getItem('refresh_token') || isCookieSession();
  } catch {
    return false;
  }
};

/** What a sign-in, sign-up or refresh answered: cookies, or tokens to keep. */
export const applySession = (data: { access_token?: string | null; refresh_token?: string | null; session?: string }) => {
  if (data?.session === COOKIE_SESSION) {
    markCookieSession();
    return;
  }
  if (!data?.access_token) throw new Error('Invalid sign-in response');
  setAuthTokens(data.access_token, data.refresh_token);
};

/**
 * Moving to cookies: a browser that still keeps tokens in localStorage swaps its
 * refresh token for the cookie session once, so nobody is signed out by the move.
 * A no-op unless the app calls the API on its own address.
 */
export const moveSessionToCookies = async () => {
  if (!SAME_ORIGIN_API || typeof window === 'undefined') return;
  const stored = getRefreshToken();
  if (!stored) {
    // An access token alone can't be swapped; it simply expires.
    if (localStorage.getItem('access_token')) localStorage.removeItem('access_token');
    return;
  }
  try {
    const response = await refreshClient.post('/api/auth/refresh', { refresh_token: stored });
    applySession(response.data);
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 400 || status === 401 || status === 403 || status === 422) clearToken();
    // Otherwise keep it and try again next time the app opens.
  }
};

// The signed-in profile, kept so the app opens straight away while the server
// confirms the session in the background. Cleared with the tokens.
const PROFILE_CACHE_KEY = 'cp:me';

export const cacheProfile = (user: unknown) => {
  if (typeof window === 'undefined' || !user) return;
  try {
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Storage full or blocked: the app just waits for the server instead.
  }
};

export const readCachedProfile = <T,>(): T | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

async function refreshAccessTokenSilently(): Promise<string | null> {
  const currentRefreshToken = getRefreshToken();
  const cookieSession = SAME_ORIGIN_API && !currentRefreshToken && isCookieSession();
  if (!currentRefreshToken && !cookieSession) {
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = refreshClient
      // With a cookie session the browser sends the refresh cookie itself.
      .post('/api/auth/refresh', cookieSession ? {} : { refresh_token: currentRefreshToken })
      .then((response) => {
        if (response.data?.session === COOKIE_SESSION) {
          markCookieSession();
          return COOKIE_SESSION;
        }
        const newAccessToken = response.data?.access_token;
        const newRefreshToken = response.data?.refresh_token;
        if (!newAccessToken || !newRefreshToken) {
          throw new Error('Invalid refresh response');
        }
        setAuthTokens(newAccessToken, newRefreshToken);
        return newAccessToken as string;
      })
      .catch((error) => {
        // Only a real "no" from the server ends the session. A timeout or a server
        // still starting up keeps the tokens, so the next try can succeed.
        const status = error?.response?.status;
        if (status === 400 || status === 401 || status === 403 || status === 422) {
          clearToken();
          return null;
        }
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

// Auth Services
export const authService = {
  googleLogin: (data: { id_token: string } & Record<string, unknown>) => api.post('/api/auth/google', data),
  acceptConsent: (data: Record<string, unknown>) => api.post('/api/users/me/consent', data),
  refresh: (refresh_token: string) => api.post('/api/auth/refresh', { refresh_token }),
  getProfile: async (timeout?: number) => {
    const response = await api.get('/api/auth/me', timeout ? { timeout } : undefined);
    return { ...response, data: mapUser(response.data) };
  },
  uploadAvatar: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    // Do not hardcode Content-Type here: the api instance's default
    // 'application/json' header must be explicitly cleared (not just
    // omitted) or it leaks onto this FormData request and the backend
    // rejects it with no CORS headers, which axios surfaces as an opaque
    // Network Error. Setting it to undefined lets the browser generate the
    // correct multipart boundary itself.
    const response = await api.post('/api/auth/avatar', formData, {
      headers: { 'Content-Type': undefined },
    });
    return { ...response, data: mapUser(response.data) };
  },
  verify: () => api.get('/api/auth/verify'),
  logout: () => api.post('/api/auth/logout'),
  // Live per backend confirmation (originally specced as a dedicated
  // POST /api/auth/verify-age — see BACKEND_SPEC_CONTENT_MODERATION.md —
  // backend instead extended the generic profile-update endpoint).
  // Provider-agnostic by design: called from the single global
  // /verify-age gate regardless of whether the user signed up via Google,
  // manual email/password, or a future OAuth provider, so it can't be
  // tied to any one signup endpoint. On success returns the updated
  // profile (200). On failure, a 403 with
  // { detail: { code: 'underage_user', ... } } means the backend's own
  // age calculation rejected the date of birth — callers must NOT treat
  // that as a fallback-to-local-success case (see
  // useAuthStore.completeAgeVerification).
  verifyAge: async (date_of_birth: string, timeout?: number) => {
    const response = await api.patch('/api/users/me', { date_of_birth }, { timeout });
    return { ...response, data: mapUser(response.data) };
  },
};

export const profileTimezoneService = {
  get: () => api.get<{ timezone: string }>('/api/profile/timezone'),
  update: (timezone: string) => api.put<{ timezone: string }>('/api/profile/timezone', { timezone }),
};

// Circle Services
export const circleService = {
  create: async (data: any) => {
    const response = await api.post('/api/circles', data);
    return { ...response, data: mapCircle(response.data) };
  },
  list: async () => {
    // The week for ticks is Mon-Sun in the viewer's timezone.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const response = await api.get('/api/circles', { params: tz ? { tz } : undefined });
    return normalizeListResponse(response, mapCircle);
  },
  // key: a private circle's invite key (?k= on its invite link). Without membership,
  // an invite or a request, a private circle is "not found" without it.
  getById: async (id: number, key?: string | null) => {
    const response = await api.get(`/api/circles/${id}`, { params: key ? { k: key } : undefined });
    return { ...response, data: mapCircle(response.data) };
  },
  listPublic: async (skip = 0, limit = 20) => {
    const response = await api.get('/api/circles/public', { params: { skip, limit } });
    return normalizeListResponse(response, mapCircle);
  },
  /** Open circles the viewer could join, best first (launch circles, people you know, active, big). */
  discover: async (q?: string, limit = 30) => {
    const tz = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
    const response = await api.get('/api/circles/discover', { params: { q: q?.trim() || undefined, limit, tz } });
    return response.data as DiscoverCircle[];
  },
  join: (id: number) => api.post(`/api/circles/${id}/join`),
  leave: (id: number) => api.post(`/api/circles/${id}/leave`),
  /** Owner only. The circle's pacts stay and move out of it. */
  remove: (id: number) => api.delete(`/api/circles/${id}`),
  updateDetails: async (id: number, data: { name?: string; description?: string }) => {
    const response = await api.patch(`/api/circles/${id}`, data);
    return { ...response, data: mapCircle(response.data) };
  },
  setVisibility: async (id: number, visibility: 'public' | 'private') => {
    const response = await api.patch(`/api/circles/${id}`, { visibility });
    return { ...response, data: mapCircle(response.data) };
  },
  listPacts: async (id: number, skip = 0, limit = 20) => {
    const response = await api.get(`/api/circles/${id}/pacts`, { params: { skip, limit } });
    return normalizeListResponse(response, mapPact);
  },
};

export const circleJoinRequestService = {
  sendRequest: (circleId: number, message?: string, key?: string | null) =>
    api.post(`/api/circles/${circleId}/join-request`, { message }, { params: key ? { k: key } : undefined }),

  listPending: (circleId: number) =>
    api.get(`/api/circles/${circleId}/join-requests`),

  listUserRequests: (userId: number) =>
    api.get(`/api/circles/user/${userId}/circle-join-requests`),

  approve: (circleId: number, requestId: number, message?: string) =>
    api.post(`/api/circles/${circleId}/join-requests/${requestId}/approve`,
      { message }),

  reject: (circleId: number, requestId: number, message?: string) =>
    api.post(`/api/circles/${circleId}/join-requests/${requestId}/reject`,
      { message }),

  withdraw: (circleId: number, requestId: number) =>
    api.post(`/api/circles/${circleId}/join-requests/${requestId}/withdraw`),

  listMembers: (circleId: number) => api.get(`/api/circles/${circleId}/members`),
};

// Pact Services
export const pactService = {
  /** Real numbers for the check-in moment: day, streak, circle progress, milestone. Members only. */
  celebration: (id: number) => api.get(`/api/pacts/${id}/celebration`, { timeout: 4000 }),
  /** Creator only. The server refuses (409) when the pact is paid or ever was. */
  remove: (id: number) => api.delete(`/api/pacts/${id}`),
  create: async (data: any) => {
    const response = await api.post('/api/pacts', data);
    return { ...response, data: mapPact(response.data) };
  },
  list: async (params?: any) => {
    const response = await api.get('/api/pacts', { params });
    const normalized = normalizeListResponse(response, mapPact);
    if (params?.circle_id) {
      normalized.data = normalized.data.filter((p: any) => p.circle_id === params.circle_id);
    }
    return normalized;
  },
  getById: async (id: number) => {
    const response = await api.get(`/api/pacts/${id}`);
    return { ...response, data: mapPact(response.data) };
  },
  update: (id: number, data: any) => api.put(`/api/pacts/${id}`, data),
  /** Anyone in the pact's group; once a day per person. Returns { nudged_by }. */
  nudge: (pactId: number, memberId: number) => api.post(`/api/pacts/${pactId}/nudge/${memberId}`),
  /** Creator only; refused once anyone has paid or after the pact has ended. */
  extend: (id: number, days: number) => api.post(`/api/pacts/${id}/extend`, { days }),
  /** YYYY-MM-DD. `last_day` is the last day itself, not end_date (the day after it). */
  changeDates: (id: number, dates: { start_date: string; last_day: string }) => api.put(`/api/pacts/${id}/dates`, dates),
  uploadProof: (id: number, payload: any) =>
    api.post(`/api/pacts/${id}/upload-proof`, payload),
  uploadProofFile: (id: number, file: File, proofType: 'photo' | 'video' | 'checklist' = 'photo', caption?: string, dayNumber?: number, onProgress?: (fraction: number) => void, extra?: { gif?: string | null; metric_value?: number | null }) => {
    const formData = new FormData();
    formData.append('proof_type', proofType);
    formData.append('file', file);
    if (caption) formData.append('caption', caption);
    if (extra?.gif) formData.append('gif', extra.gif);
    if (extra?.metric_value != null && Number.isFinite(extra.metric_value)) formData.append('metric_value', String(extra.metric_value));
    if (typeof dayNumber === 'number') formData.append('day_number', String(dayNumber));
    // See uploadAvatar above: Content-Type must be explicitly cleared, not
    // hardcoded to 'multipart/form-data', or the request 400s silently and
    // surfaces to the user as an opaque Network Error.
    return api.post(`/api/pacts/${id}/upload-proof-file`, formData, {
      headers: { 'Content-Type': undefined },
      timeout: 120000,
      onUploadProgress: onProgress
        ? (event: any) => {
            if (event?.total) onProgress(Math.min(1, event.loaded / event.total));
          }
        : undefined,
    });
  },
  listProofs: async (id: number, limit = 20, skip = 0) => {
    const response = await api.get(`/api/pacts/${id}/proofs`, { params: { skip, limit } });
    return normalizeListResponse(response, mapProof);
  },
  vote: (id: number, vote: 'support' | 'skip' | 'believe' | 'doubt') => {
    const path = vote === 'support' || vote === 'believe' ? 'vote-support' : 'vote-skip';
    return api.post(`/api/pacts/${id}/${path}`);
  },
  skip: (id: number) => api.post(`/api/pacts/${id}/vote-skip`),
  join: (id: number) => api.post(`/api/pacts/${id}/join`),
  report: (id: number, reason: 'fake_or_ai' | 'spam' | 'offensive') =>
    api.post(`/api/pacts/${id}/report`, { reason }),
  /** Report one moment (a photo or video check-in) to the team. */
  reportMoment: (pactId: number, proofId: number, reason: MomentReportReason, note?: string) =>
    api.post(`/api/pacts/${pactId}/proofs/${proofId}/report`, { reason, note: note || undefined }),
  getReportCount: (id: number) => api.get(`/api/pacts/${id}/report-count`),
  getReportLogs: (id: number) => api.get(`/api/pacts/${id}/report-logs`),
  getMyReports: (skip = 0, limit = 20) =>
    api.get('/api/pacts/my-reports', { params: { skip, limit } }),
  getVotes: (id: number) => api.get(`/api/pacts/${id}/votes`),
  personalized: (skip = 0, limit = 20) => api.get('/api/pacts/feed/personalized', { params: { skip, limit } }),
};

/** One suggested pact with its "why" line (backend services/suggestions.py). */
export type SuggestedPact = { pact: any; reason: string; reason_kind: 'people' | 'topic' | 'timing' | 'new' | 'popular' | string };

/** Pact suggestions, topics and the viewer's own goal. Only Everyone pacts reach people
 * who don't follow the creator; the server enforces it (rule zero). */
export interface OccasionStarter {
  id: number;
  title: string;
  prompt: string;
  examples: string[];
  topic: string;
  opens_on: string;
  closes_on: string;
  /** yyyy-mm-dd; never in the past (the server moves it to today). */
  pact_start: string | null;
  pact_days: number | null;
}

export interface ShowedUp {
  day: number;
  total_days: number | null;
  people: number;
  today: number;
  /** Weekly and monthly pacts: `weeks` has people who posted in each week or month so far, the first one first. */
  weekly?: boolean;
  period?: 'day' | 'week' | 'month';
  weeks?: number[];
  /** People who posted on each day so far, Day 1 first. */
  days: number[];
}

/** Occasion starters (New pact) and shared day counts on Everyone pacts. */
export const occasionService = {
  current: async () => (await api.get('/api/occasions/current')).data as OccasionStarter[],
  showedUp: async (pactId: number) => (await api.get(`/api/pacts/${pactId}/showed-up`)).data as ShowedUp,
};

export const circleDigestService = {
  set: async (circleId: number, on: boolean) => (await api.post(`/api/circles/${circleId}/weekly-digest`, { on })).data as { on: boolean },
};

export const suggestionService = {
  list: async (surface: 'home' | 'similar' = 'home', options: { pactId?: number; limit?: number } = {}) => {
    const response = await api.get('/api/suggestions', { params: { surface, pact_id: options.pactId, limit: options.limit ?? 8 } });
    const items = (response.data?.items || []) as SuggestedPact[];
    return items.map((item) => ({ ...item, pact: mapPact(item.pact) }));
  },
  /** open | send (shared out of the app) | hide ("Not for me"). Never throws. */
  event: (pactId: number, type: 'open' | 'send' | 'hide') =>
    api.post('/api/suggestions/events', { pact_id: pactId, type }).catch(() => undefined),
  topicPacts: async (topic: string, limit = 20) => {
    const response = await api.get(`/api/topics/${encodeURIComponent(topic)}/pacts`, { params: { limit } });
    return { topic: String(response.data?.topic || topic), total: Number(response.data?.total || 0), items: ((response.data?.items || []) as any[]).map(mapPact) };
  },
  setTopics: (pactId: number, topics: string[]) => api.put(`/api/pacts/${pactId}/topics`, { topics }),
  getProfile: async () => (await api.get('/api/me/suggestions-profile')).data as { show_up_goal: string | null; personalised_suggestions: boolean },
  saveProfile: async (body: { show_up_goal: string | null; personalised_suggestions: boolean }) =>
    (await api.put('/api/me/suggestions-profile', body)).data as { show_up_goal: string | null; personalised_suggestions: boolean },
};

/** Pact chat (members' room in Followers and Circle pacts; watchers' room in paid pacts). Never public. */
export type ChatRoom = 'members' | 'watchers'
export type ChatMessage = {
  id: number
  room: ChatRoom
  kind: 'text' | 'question' | 'moment'
  user: { id: number | null; name: string; username: string | null; avatar_url: string | null; on_fire?: boolean | null }
  is_mine: boolean
  is_creator: boolean
  body: string
  state: 'ok' | 'deleted' | 'removed' | 'hidden'
  created_at: string
  day_number: number
  reply_to: { id: number; name: string; body: string } | null
  story_id: number | null
  pinned: boolean
  answered: boolean
  reactions: { emoji: string; count: number; mine: boolean }[]
}
export type ChatPage = {
  pact: { id: number; title: string; creator_id: number; duration_days: number | null; weekly?: boolean; period?: 'day' | 'week' | 'month'; start_date: string | null; visibility: string; rooms: ChatRoom[] }
  room: ChatRoom
  is_creator: boolean
  closed: boolean
  can_post: boolean
  post_hint: string | null
  watchers_mode: 'creator' | 'questions' | 'everyone' | null
  slow_mode: boolean
  people: number
  muted: boolean
  last_read_id: number
  pinned: ChatMessage | null
  has_more: boolean
  messages: ChatMessage[]
}
export type ChatSummary = {
  pact_id: number
  room: ChatRoom
  title: string
  visibility: string
  is_creator: boolean
  closed: boolean
  muted: boolean
  people: number
  last: string | null
  last_at: string | null
  unread: number
  duration_days: number | null
  start_date: string | null
  /** The pact's newest photo, or its newest video when it has no photo. */
  photo_url?: string | null
  video_url?: string | null
  /** The circle of a circle pact, when you're in it. */
  circle?: { id: number; name: string; icon_emoji: string | null; photo_url: string | null } | null
}
export type ChatPerson = { id: number; name: string; username: string | null; avatar_url: string | null; on_fire?: boolean | null; is_creator: boolean; removed: boolean; in_pact: boolean }

export const chatService = {
  get: async (pactId: number, room: ChatRoom, beforeId?: number) =>
    (await api.get(`/api/pacts/${pactId}/chat`, { params: { room, before_id: beforeId } })).data as ChatPage,
  send: async (pactId: number, body: { room: ChatRoom; body: string; kind?: 'text' | 'question'; reply_to_id?: number | null }) =>
    (await api.post(`/api/pacts/${pactId}/chat/messages`, body)).data as ChatMessage,
  react: async (messageId: number, emoji: string | null) => (await api.post(`/api/chat/messages/${messageId}/react`, { emoji })).data as ChatMessage,
  remove: (messageId: number) => api.delete(`/api/chat/messages/${messageId}`),
  report: (messageId: number, reason: string) => api.post(`/api/chat/messages/${messageId}/report`, { reason }),
  pin: (messageId: number, pinned: boolean) => api.post(`/api/chat/messages/${messageId}/pin`, null, { params: { pinned } }),
  read: (pactId: number, room: ChatRoom, lastId: number) => api.post(`/api/pacts/${pactId}/chat/read`, { room, last_id: lastId }).catch(() => undefined),
  mute: (pactId: number, room: ChatRoom, muted: boolean) => api.put(`/api/pacts/${pactId}/chat/mute`, { room, muted }),
  people: async (pactId: number, room: ChatRoom) => ((await api.get(`/api/pacts/${pactId}/chat/people`, { params: { room } })).data?.people || []) as ChatPerson[],
  removePerson: (pactId: number, room: ChatRoom, userId: number) => api.post(`/api/pacts/${pactId}/chat/people/${userId}/remove`, null, { params: { room } }),
  restorePerson: (pactId: number, room: ChatRoom, userId: number) => api.post(`/api/pacts/${pactId}/chat/people/${userId}/restore`, null, { params: { room } }),
  settings: (pactId: number, body: { watchers_mode: 'creator' | 'questions' | 'everyone'; slow_mode: boolean }) => api.put(`/api/pacts/${pactId}/chat/settings`, body),
  mine: async () => ((await api.get('/api/me/chats')).data?.chats || []) as ChatSummary[],
  /** Remove from pact: not a quit for them, they can't rejoin, and they leave its chat. */
  removeFromPact: (pactId: number, userId: number) => api.post(`/api/pacts/${pactId}/members/${userId}/remove`),
}

export const blockService = {
  block: (userId: number) => api.post(`/api/users/${userId}/block`),
  unblock: (userId: number) => api.delete(`/api/users/${userId}/block`),
  list: async () => ((await api.get('/api/me/blocks')).data?.blocked || []) as { id: number; name: string; username: string | null; avatar_url: string | null; on_fire?: boolean | null; blocked_at: string }[],
}

// Cheers (photo-only encouragement posts from non-creator members)
// Pact Join Requests (NEW)
export const joinRequestService = {
  sendRequest: (pactId: number, message?: string) =>
    api.post(`/api/pacts/${pactId}/join-request`, { message }),
  
  listPending: (pactId: number) =>
    api.get(`/api/pacts/${pactId}/join-requests`),
  
  listUserRequests: (userId: number) =>
    api.get(`/api/pacts/user/${userId}/join-requests`),
  
  approve: (pactId: number, requestId: number, message?: string) =>
    api.post(`/api/pacts/${pactId}/join-requests/${requestId}/approve`, 
      { message }),
  
  reject: (pactId: number, requestId: number, message?: string) =>
    api.post(`/api/pacts/${pactId}/join-requests/${requestId}/reject`,
      { message }),
  
  withdraw: (pactId: number, requestId: number) =>
    api.post(`/api/pacts/${pactId}/join-requests/${requestId}/withdraw`),
  
  listParticipants: (pactId: number) =>
    api.get(`/api/pacts/${pactId}/participants`),
  
  leavePact: (pactId: number) =>
    api.delete(`/api/pacts/${pactId}/leave`),
};

// Verification Services
export const verificationService = {
  create: (pactId: number, data: any) =>
    api.post(`/api/verifications/${pactId}`, data),
  getByPactId: (pactId: number) =>
    api.get(`/api/verifications/${pactId}`),
  getStats: (pactId: number) =>
    api.get(`/api/verifications/${pactId}/stats`),
};

// Shorts Services (Feed, Reactions, Views)
export const shortsService = {
  getFeed: (page?: number, limit?: number) =>
    api.get('/api/shorts/feed', { params: { page, limit } }),
  react: (shortId: number, reactionType: string) =>
    api.post(`/api/shorts/${shortId}/react`, null, { params: { reaction: reactionType } }),
  recordView: (shortId: number) =>
    api.post(`/api/shorts/${shortId}/view`),
  getById: (shortId: number) =>
    api.get(`/api/shorts/${shortId}`),
};

// User Services
export type SearchKind = 'all' | 'people' | 'pacts' | 'circles'
export interface SearchPerson { id: number; username: string; full_name: string | null; avatar_url: string | null; on_fire?: boolean | null }
export interface SearchPact {
  id: number
  title: string
  status: 'active' | 'completed' | 'failed' | string
  day: number | null
  total_days: number | null
  join_count: number
  circle_name: string | null
  creator: SearchPerson | null
  /** Newest photo, and whether you're in it or can join. Missing from an older server. */
  cover_url?: string | null
  is_mine?: boolean
  can_join?: boolean
}
export interface SearchCircle { id: number; name: string; icon_emoji: string | null; photo_url: string | null; member_count: number; is_official: boolean }
export interface SearchResults { query: string; type: SearchKind; people: SearchPerson[]; pacts: SearchPact[]; circles: SearchCircle[] }

/** One search for people, public pacts and public circles (GET /api/search). */
export const searchService = {
  search: (query: string, type: SearchKind = 'all', limit = 30, signal?: AbortSignal) =>
    api.get<SearchResults>('/api/search', { params: { q: query, type, limit }, signal }),
};

export const userService = {
  getById: (id: number) => api.get(`/api/users/${id}`),
  /** The profile's Moments grid: everything they posted, any pact, newest first (filtered for you). */
  getMoments: async (userId: number, skip = 0, limit = 30) => {
    const response = await api.get(`/api/users/${userId}/moments`, { params: { skip, limit } });
    return response.data as { data: any[]; total: number };
  },
  getByUsername: (username: string) => api.get(`/api/users/by-username/${username}`),
  update: (id: number, data: any) => api.put(`/api/users/${id}`, data),
  getFollowers: (userId: number) => api.get(`/api/users/${userId}/followers`),
  getFollowing: (userId: number) => api.get(`/api/users/${userId}/following`),
  getRelationship: (userId: number) => api.get(`/api/users/${userId}/relationship`),
  getCircles: (userId: number) => api.get(`/api/users/${userId}/circles`),
  getStats: (userId: number) => api.get(`/api/users/${userId}/stats`),
  /** Running followers-only pacts the viewer can't see yet: a count and kinds, never titles. */
  getFollowersOnly: (userId: number) =>
    api.get<{ total: number; hidden: number; categories: string[]; unlocked: boolean }>(`/api/users/${userId}/followers-only`),
  getPacts: async (userId: number) => {
    const response = await api.get(`/api/users/${userId}/pacts`);
    return { ...response, data: (response.data || []).map(mapPact) };
  },
  search: (query: string, limit?: number) =>
    api.get('/api/users/search', { params: { q: query, limit } }),
};

// Leaderboard Services
export const leaderboardService = {
  /** A circle's board, ranked by days showed up. Members only. */
  circleBoard: (circleId: number, period: 'week' | 'month' | 'all', tz?: string) =>
    api.get(`/api/circles/${circleId}/leaderboard`, { params: { period, tz } }),
};

// Social Services (Likes, Comments, Shares)
export interface MomentQuestion {
  proof_id: number;
  day_number?: number | null;
  question: string;
  options: { index: number; label: string; count: number }[];
  answer_count: number;
  my_answer?: number | null;
}

export const socialService = {
  // Pact Interactions
  likePact: (pactId: number) => api.post(`/api/pacts/${pactId}/like`),
  unlikePact: (pactId: number) => api.delete(`/api/pacts/${pactId}/like`),
  getPactLikes: (pactId: number) => api.get(`/api/pacts/${pactId}/likes`),
  
  // Comments
  /** dayNumber: which day's moment it's about (left out: the latest moment; replies take their parent's). */
  /** momentId: the photo or video it's written under. */
  addComment: (pactId: number, text: string, parentId?: number | null, dayNumber?: number | null, momentId?: number | null, textId?: number | null) =>
    api.post(`/api/pacts/${pactId}/comments`, {
      text,
      ...(parentId ? { parent_id: parentId } : {}),
      ...(!parentId && momentId ? { moment_id: momentId } : {}),
      ...(!parentId && textId ? { text_id: textId } : {}),
      ...(!parentId && !momentId && !textId && typeof dayNumber === 'number' ? { day_number: dayNumber } : {}),
    }),
  /** Days that have comments, newest first; day_number null = older comments ("Earlier"). */
  getCommentDays: (pactId: number) =>
    api
      .get(`/api/pacts/${pactId}/comments/days`)
      .then((response) => (Array.isArray(response.data) ? response.data : []) as { day_number: number | null; count: number }[]),
  /** The poster adds or changes the question under their moment. A blank question removes it. */
  setMomentQuestion: (pactId: number, proofId: number, question: string, options: string[]) =>
    api.put(`/api/pacts/${pactId}/proofs/${proofId}/question`, { question, options }).then((response) => response.data as MomentQuestion | null),
  answerMomentQuestion: (pactId: number, proofId: number, option: number) =>
    api.post(`/api/pacts/${pactId}/proofs/${proofId}/answer`, { option }).then((response) => response.data as MomentQuestion),
  clearMomentAnswer: (pactId: number, proofId: number) =>
    api.delete(`/api/pacts/${pactId}/proofs/${proofId}/answer`).then((response) => response.data as MomentQuestion),
  likeComment: (pactId: number, commentId: number) =>
    api.post(`/api/pacts/${pactId}/comments/${commentId}/like`),
  unlikeComment: (pactId: number, commentId: number) =>
    api.delete(`/api/pacts/${pactId}/comments/${commentId}/like`),
  getComment: (pactId: number, commentId: number) =>
    api.get(`/api/pacts/${pactId}/comments/${commentId}`).then((response) => response.data),
  getReplies: (pactId: number, commentId: number, skip = 0, limit = 50) =>
    api.get(`/api/pacts/${pactId}/comments/${commentId}/replies`, { params: { skip, limit } }).then((response) => ({
      rows: Array.isArray(response.data?.data) ? response.data.data : [],
      total: Number(response.data?.pagination?.total ?? 0),
    })),
  deleteComment: (pactId: number, commentId: number) =>
    api.delete(`/api/pacts/${pactId}/comments/${commentId}`),
  /** day: only that day's comments (0 = "Earlier", comments from before days); left out: all. momentId: only that photo's. textId: only that text post's. */
  getComments: (pactId: number, skip = 0, limit = 20, sort: 'top' | 'newest' | 'oldest' = 'oldest', day?: number | null, momentId?: number | null, textId?: number | null) =>
    api.get(`/api/pacts/${pactId}/comments`, { params: { skip, limit, sort, ...(typeof day === 'number' ? { day } : {}), ...(momentId ? { moment_id: momentId } : {}), ...(textId ? { text_id: textId } : {}) } }).then((response) => {
      const payload = response.data;
      const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.comments)
            ? payload.comments
            : [];
      const pagination = payload?.pagination ?? { skip, limit, total: rows.length };

      return { ...response, data: rows, pagination };
    }),
  
  // Shares
  sharePact: (pactId: number, platform?: string) =>
    api.post(`/api/pacts/${pactId}/share`, { platform }),
  getShares: (pactId: number) => api.get(`/api/pacts/${pactId}/shares`),
};

// Notification Services
export const notificationService = {
  list: (skip?: number, limit?: number) =>
    api.get('/api/notifications', { params: { skip, limit } }),
  markAsRead: (notificationId: number) =>
    api.post(`/api/notifications/${notificationId}/read`),
  markAllAsRead: () => api.post('/api/notifications/read-all'),
  delete: (notificationId: number) =>
    api.delete(`/api/notifications/${notificationId}`),
  getUnreadCount: () => api.get('/api/notifications/unread-count'),
};

// Push Notification Services (Firebase Cloud Messaging)
//
// None of these are live on the backend yet — see
// BACKEND_SPEC_PUSH_NOTIFICATIONS.md for the push_subscriptions schema,
// preferences shape, and scheduling contract. Same "degrade gracefully"
// convention as circleAdvancedService.inviteUser: callers treat a
// 404/501 here as "not available yet", not a real failure.
export interface PushPreferences {
  daily_reminder: boolean;
  reminder_hour: 9 | 13 | 19;
  last_call: boolean;
  circle_nudges: boolean;
  comments: boolean;
  circle_pacts: boolean;
  dares: boolean;
  /** Devices with push turned on for this account. */
  devices: number;
}

export const pushService = {
  vapidKey: () => api.get<{ public_key: string | null; enabled: boolean }>('/api/push/vapid-key'),
  subscribe: (body: { subscription: { endpoint: string; keys: { p256dh: string; auth: string } }; timezone: string; user_agent?: string }) =>
    api.post<PushPreferences>('/api/push/subscribe', body),
  unsubscribe: (endpoint: string) => api.post<PushPreferences>('/api/push/unsubscribe', { endpoint }),
  getPreferences: () => api.get<PushPreferences>('/api/push/preferences'),
  updatePreferences: (preferences: Partial<Omit<PushPreferences, 'devices'>>) =>
    api.put<PushPreferences>('/api/push/preferences', preferences),
  sendTest: () => api.post<{ sent: number }>('/api/push/test'),
};

// Follow Services
export const followService = {
  request: (userId: number) => api.post(`/api/follows/${userId}`),
  accept: (followId: number) => api.post(`/api/follows/${followId}/accept`),
  reject: (followId: number) => api.post(`/api/follows/${followId}/reject`),
  remove: (followId: number) => api.delete(`/api/follows/${followId}`),
  pending: () => api.get('/api/follows/pending'),
  state: (userId: number) => api.get(`/api/follows/state/${userId}`),
  setAnnouncements: (userId: number, muted: boolean) => api.post(`/api/follows/state/${userId}/announcements`, null, { params: { muted } }),
};

export type MomentReportReason = 'fake_or_ai' | 'spam' | 'offensive' | 'harmful' | 'scam';

// Feed Services (Personalized feed, trending, discover)
export const feedService = {
  /** `paid` limits the feed to pacts you can pay to watch (priced, not yours, not already open to you). */
  getPersonalized: (skip?: number, limit?: number, category?: string, paid?: boolean) =>
    api.get('/api/feed', { params: { skip, limit, category, ...(paid ? { paid: true } : {}) }, timeout: 12000 }).then((response) => normalizeListResponse(response, mapPact)),
  getTrending: (skip?: number, limit?: number) =>
    api.get('/api/feed', { params: { skip, limit, category: 'trending' } }).then((response) => normalizeListResponse(response, mapPact)),
  getDiscover: (skip?: number, limit?: number) =>
    api.get('/api/feed', { params: { skip, limit } }).then((response) => normalizeListResponse(response, mapPact)),
  getFollowingFeed: (skip?: number, limit?: number) =>
    api.get('/api/feed', { params: { skip, limit } }).then((response) => normalizeListResponse(response, mapPact)),
};

// Pact Advanced Services
export const pactAdvancedService = {
  getPublicPacts: (skip?: number, limit?: number) =>
    api.get('/api/pacts', { params: { skip, limit } }).then((response) => normalizeListResponse(response, mapPact)),
  getMyPacts: async (skip?: number, limit?: number) => {
    const response = await api.get('/api/my-pacts', { params: { skip, limit }, timeout: 12000 });
    return normalizeListResponse(response, mapPact);
  },
  getPactsByUser: async (userId: number, skip?: number, limit?: number) => {
    const response = await api.get(`/api/pacts/user/${userId}/created`, { params: { skip, limit } });
    return normalizeListResponse(response, mapPact);
  },
  getJoinedPactsByUser: async (userId: number, skip?: number, limit?: number) => {
    const response = await api.get(`/api/pacts/user/${userId}/joined`, { params: { skip, limit } });
    return normalizeListResponse(response, mapPact);
  },
  /** Your profile: started and joined pacts, the one you last posted in first (backend orders it). */
  getProfilePacts: async (userId: number) => {
    const response = await api.get(`/api/pacts/user/${userId}/profile`);
    return { ...response, data: ((response.data?.data || []) as any[]).map((raw) => ({ ...mapPact(raw), last_active_at: raw.last_active_at ?? null })) };
  },
  getVotedPactsByUser: async (userId: number, skip?: number, limit?: number) => {
    const response = await api.get(`/api/pacts/user/${userId}/voted`, { params: { skip, limit } });
    return normalizeListResponse(response, mapPact);
  },
  getPactsByCircle: (circleId: number, skip?: number, limit?: number) =>
    circleService.listPacts(circleId, skip, limit),
  searchPacts: (query: string, skip?: number, limit?: number) =>
    api.get('/api/pacts', { params: { skip, limit } }).then((response) => ({
      ...response,
      data: (response.data || []).filter((p: any) =>
        String(p.title || '').toLowerCase().includes(query.toLowerCase()) ||
        String(p.description || '').toLowerCase().includes(query.toLowerCase())
      ),
    })),
  getProofHistory: (pactId: number) =>
    api.get(`/api/pacts/${pactId}`),
  // NOTE: GET /api/pacts/{id}/matches does not exist on the live backend
  // yet — see BACKEND_SPEC_MUTUAL_GOAL_MATCHING.md. Wired as if it already
  // exists so no frontend rework is needed once it's deployed; the caller
  // (useGoalMatches) already downgrades a 404/network error to "no matches"
  // instead of a generic error state.
  getCategoryMatches: (pactId: number, limit = 6) =>
    api.get(`/api/pacts/${pactId}/matches`, { params: { limit } }),
};

// Dare Services
// The backend's real field names are respond_by/complete_by/audience/
// recipient_count/my_recipient_status — NOT the respond_by_date/
// complete_by_date/visibility/*Count names an earlier pass assumed. Reading
// the wrong (always-undefined) fields is what produced "Invalid Date" and a
// permanently unreachable Claim flow. See src/types/index.ts for the full
// real Dare shape.
export const mapDare = (raw: any) => ({
  ...raw,
  dare_uuid: raw?.dare_uuid ?? String(raw?.id ?? ''),
  recipientCount: raw?.recipient_count ?? raw?.recipients?.length ?? 0,
  isPendingForMe: raw?.my_recipient_status === 'pending',
  isAcceptedByMe: raw?.my_recipient_status === 'accepted',
  isCompletedByMe: raw?.my_recipient_status === 'completed',
  isDeclinedByMe: raw?.my_recipient_status === 'declined',
  creatorAvatarUrl: raw?.creator_avatar_url ?? raw?.creator?.avatar_url ?? null,
  timeRemaining: formatTimeRemaining(raw?.complete_by),
});

export const dareService = {
  create: async (data: any) => {
    const response = await api.post('/api/dares', data);
    return { ...response, data: mapDare(response.data) };
  },
  list: async (skip = 0, limit = 20) => {
    const response = await api.get('/api/dares', { params: { skip, limit } });
    return normalizeListResponse(response, mapDare);
  },
  getFeed: async (skip = 0, limit = 20) => {
    const response = await api.get('/api/dares/feed', { params: { skip, limit } });
    return normalizeListResponse(response, mapDare);
  },
  /** The CirclePact dare open to join right now, or null. Older backends 404/422 here: treated as none. */
  getToday: async () => {
    try {
      const response = await api.get('/api/dares/today');
      return response.data ?? null;
    } catch {
      return null;
    }
  },
  /** Dares anyone on CirclePact can take right now, newest first. `home`: yours, then people you follow, then the rest, ending soonest first. */
  getOpen: async (skip = 0, limit = 20, order: 'new' | 'home' = 'new') => {
    const response = await api.get('/api/dares/open', { params: order === 'new' ? { skip, limit } : { skip, limit, order } });
    return normalizeListResponse(response, mapDare);
  },
  /** Dare everyone on CirclePact. */
  createOpen: async (data: any) => {
    const response = await api.post('/api/dares/open', data);
    return { ...response, data: mapDare(response.data) };
  },
  getMine: async (skip = 0, limit = 20) => {
    const response = await api.get('/api/dares/mine', { params: { skip, limit } });
    return normalizeListResponse(response, mapDare);
  },
  getById: async (id: number) => {
    const response = await api.get(`/api/dares/${id}`);
    return { ...response, data: mapDare(response.data) };
  },
  /** Who's in a dare to everyone, and what they posted once you've posted yours. */
  getPeople: async (openDareId: number): Promise<OpenDareWall> => (await api.get<OpenDareWall>(`/api/dares/${openDareId}/people`)).data,
  /** Report one person's proof in a dare to everyone; `id` is their own dare. You stay in the dare. */
  reportProof: (id: number, reason: string, note?: string) => api.post(`/api/dares/${id}/proof/report`, { reason, note: note || undefined }),
  /** The sender and the person who did it, talking under the proof. Only the two of them can. */
  getTalk: async (id: number, beforeId?: number) => (await api.get<DareTalkPage>(`/api/dares/${id}/talk`, { params: { before_id: beforeId } })).data,
  say: async (id: number, body: string) => (await api.post<DareTalkMessage>(`/api/dares/${id}/talk`, { body })).data,
  readTalk: (id: number, lastId: number) => api.post(`/api/dares/${id}/talk/read`, { last_id: lastId }),
  deleteTalk: (id: number, messageId: number) => api.delete(`/api/dares/${id}/talk/${messageId}`),
  reportTalk: (id: number, messageId: number, reason: string) => api.post(`/api/dares/${id}/talk/${messageId}/report`, { reason }),
  claim: (id: number) => api.post(`/api/dares/${id}/claim`),
  accept: (id: number) => api.post(`/api/dares/${id}/accept`),
  /** Before saying yes: ask once for a bigger reward. */
  askMore: (id: number, amount: number, note?: string) => api.post(`/api/dares/${id}/ask-more`, { amount, note: note || undefined }),
  /** The creator agrees to the amount asked, or keeps it as it was. */
  answerAsk: (id: number, agree: boolean) => api.post(`/api/dares/${id}/ask-more/answer`, { agree }),
  /** The sender cheers on whoever said yes, up to twice while they're doing it. */
  cheer: async (id: number) => {
    const response = await api.post(`/api/dares/${id}/cheer`);
    return { ...response, data: mapDare(response.data) };
  },
  decline: (id: number) => api.post(`/api/dares/${id}/decline`),
  /** One video, or up to 4 photos sent together as one proof. */
  uploadProof: (id: number, files: File | File[], proofType: 'photo' | 'video' | 'checklist' = 'photo', caption?: string) => {
    const formData = new FormData();
    for (const file of Array.isArray(files) ? files : [files]) formData.append('files', file);
    formData.append('proof_type', proofType);
    if (caption) formData.append('caption', caption);
    // See uploadAvatar above: Content-Type must be explicitly cleared, not
    // hardcoded to 'multipart/form-data', or the request 400s silently and
    // surfaces to the user as an opaque Network Error.
    return api.post(`/api/dares/${id}/upload-proof`, formData, {
      headers: { 'Content-Type': undefined },
      // Photos go up at their full size, up to four at once: give a slow connection time.
      timeout: 180000,
    });
  },
  verify: (id: number, data: any) => api.post(`/api/dares/${id}/verify`, data),
  cancel: (id: number) => api.delete(`/api/dares/${id}`),
  /** Dare everyone else in one of your circles; each person gets their own dare. */
  createForCircle: (data: any) => api.post('/api/dares/circle', data),
  report: (id: number, reason: string, note?: string) => api.post(`/api/dares/${id}/report`, { reason, note: note || undefined }),
  /** Step out of a dare you accepted. Never counts as a fail. */
  leave: (id: number) => api.post(`/api/dares/${id}/leave`),
  /** Delete your own proof for a dare. */
  deleteProof: (id: number) => api.delete(`/api/dares/${id}/proof`),
  /** Creator: was it done? */
  review: async (id: number, done: boolean) => {
    const response = await api.post(`/api/dares/${id}/review`, { done });
    return { ...response, data: mapDare(response.data) };
  },
  /** Creator: the proof doesn't show it. The doer gets a day to send new proof; once per dare. */
  askAgain: async (id: number) => {
    const response = await api.post(`/api/dares/${id}/ask-again`);
    return { ...response, data: mapDare(response.data) };
  },
  /** Doer: "I did do it", after the creator marked it not done. Once per dare. */
  secondLook: async (id: number, note?: string) => {
    const response = await api.post(`/api/dares/${id}/second-look`, { note: note || undefined });
    return { ...response, data: mapDare(response.data) };
  },
  /** Creator: back out after proof. Costs Circle Score points. */
  optOut: async (id: number) => {
    const response = await api.post(`/api/dares/${id}/opt-out`);
    return { ...response, data: mapDare(response.data) };
  },
  /** Creator: who to pay, how much, and the code for the UPI note. */
  rewardStart: (id: number) =>
    api.post<{ status: string; amount: number; code: string; upi_id: string; payee_name?: string | null }>(`/api/dares/${id}/reward/start`),
  /** `upiRef` only goes with "sent": the UPI reference number, if they added it. */
  rewardStep: async (id: number, step: 'sent' | 'received' | 'not-received', upiRef?: string) => {
    const response = await api.post(`/api/dares/${id}/reward/${step}`, step === 'sent' && upiRef ? { upi_ref: upiRef } : undefined);
    return { ...response, data: mapDare(response.data) };
  },
  /** They did it and have no UPI ID yet: a nudge to add one, once a day. */
  askForUpi: (id: number) => api.post(`/api/dares/${id}/reward/ask-upi`),
  /** The doer shows it in Discover (or either side takes it down). */
  share: async (id: number, shared: boolean) => {
    const response = await api.post(`/api/dares/${id}/share`, { shared });
    return { ...response, data: mapDare(response.data) };
  },
  getRecipients: async (id: number, skip = 0, limit = 20) => {
    const response = await api.get(`/api/dares/${id}/recipients`, { params: { skip, limit } });
    return normalizeListResponse(response);
  },
  getStats: (id: number) => api.get(`/api/dares/${id}/verify/stats`),
};

// Circle Advanced Services
export const circleAdvancedService = {
  getPublicCircles: (skip?: number, limit?: number) =>
    api.get('/api/circles/public', { params: { skip, limit } }),
  searchCircles: (query: string, skip?: number, limit?: number) =>
    api.get('/api/circles/public', { params: { skip, limit } }).then((response) => ({
      ...response,
      data: (response.data || []).filter((c: any) =>
        String(c.name || '').toLowerCase().includes(query.toLowerCase()) ||
        String(c.description || '').toLowerCase().includes(query.toLowerCase())
      ),
    })),
  // NOTE: POST /api/circles/{id}/invite (direct invite by user_id, not a
  // shareable link) does not exist on the live backend yet — confirmed
  // against the OpenAPI schema, which only exposes /join and
  // /join-request. This is being built separately (outside this repo) by
  // the backend developer. The call is wired as if the endpoint already
  // exists so no frontend rework is needed once it's deployed; callers
  // (useInviteUserToCircle) already downgrade the resulting 404 to a
  // friendly "not available yet" toast instead of a generic error.
  inviteUser: (circleId: number, userId: number, message?: string) =>
  api.post(`/api/circles/${circleId}/invite`, { user_id: userId, message }),
  // Pending invites in a circle (members only), so the invite screens show "Invited".
  listInvites: (circleId: number) => api.get(`/api/circles/${circleId}/invites`),
  removeMember: (circleId: number, userId: number) =>
  api.delete(`/api/circles/${circleId}/members/${userId}`),
  updateMember: (circleId: number, userId: number, data: any) =>
  api.put(`/api/circles/${circleId}/members/${userId}`, data),
  getLeaderboard: (circleId: number) =>
  api.get(`/api/circles/${circleId}/leaderboard`),
  // POST /api/circles/{id}/members/{user_id}/nudge — NOT YET LIVE on the
  // backend. Per BACKEND_SPEC_PUSH_NOTIFICATIONS.md section 2 (type 3,
  // `circle_nudges`), the notification infrastructure to send the actual
  // push already exists (NotificationType enum, persistence, list/read
  // endpoints) — this endpoint is the one missing piece: it should look up
  // the target member, create a `circle_nudges`-typed notification row for
  // them, and call the same shared `send_push` helper the rest of that
  // spec defines. No request body needed (circle_id + user_id in the path
  // fully identify the nudge; the sender is the authenticated caller).
  // Wired as if it already exists, same convention as inviteUser above —
  // callers (handleNudgeMember in circles/[id]/page.tsx) downgrade a 404
  // to a friendly "not available yet" toast rather than a generic error.
  nudgeMember: (circleId: number, userId: number) =>
  api.post(`/api/circles/${circleId}/members/${userId}/nudge`),
  // POST /api/circles/{id}/photo — mirrors authService.uploadAvatar.
  // Callers (ReviewStep) still treat a failure here as best-effort so a
  // transient network error doesn't block circle creation; the emoji
  // fallback renders fine either way.
  uploadPhoto: async (circleId: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  // Do not hardcode Content-Type here: see uploadAvatar in authService —
  // the api instance's default 'application/json' header must be
  // explicitly cleared or the backend rejects the multipart request.
  const response = await api.post(`/api/circles/${circleId}/photo`, formData, {
  headers: { 'Content-Type': undefined },
  });
  return response;
  },
  uploadCover: (circleId: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post(`/api/circles/${circleId}/cover`, formData, { headers: { 'Content-Type': undefined } });
  },
  removePhoto: (circleId: number) => api.delete(`/api/circles/${circleId}/photo`),
  removeCover: (circleId: number) => api.delete(`/api/circles/${circleId}/cover`),
  };

// Pending Circle Invites (recipient side of circleAdvancedService.inviteUser)
// Receiving-end counterpart to POST /api/circles/{id}/invite. Confirmed
// live against the deployed OpenAPI schema: accept/decline are nested
// under circle_id, not addressable by invite id alone —
// /api/circles/{circle_id}/invite/{invite_id}/accept|decline — while the
// list endpoint is a flat /api/users/me/circle-invites returning
// { id, circle_id, invited_by_user_id, status, created_at } records
// (enriched client-side in useMyCircleInvites via circleService/userService
// lookups since the list response has no nested circle/inviter details).
export const circleInviteService = {
  listMine: () => api.get('/api/users/me/circle-invites'),
  accept: (circleId: number, inviteId: number) =>
    api.post(`/api/circles/${circleId}/invite/${inviteId}/accept`),
  decline: (circleId: number, inviteId: number) =>
    api.post(`/api/circles/${circleId}/invite/${inviteId}/decline`),
};

export default api;
