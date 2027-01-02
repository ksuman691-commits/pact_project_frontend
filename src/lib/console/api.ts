'use client';

import axios, { AxiosError, AxiosRequestConfig } from 'axios';

/**
 * The console's own API client. It never sends the app's login, and the app's
 * client never sends this one: a console session lives only in this tab
 * (sessionStorage), so closing the tab signs you out.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://pact-project-backend-v2.onrender.com';
const KEY = 'cp_console_session';

export type TeamRole = 'owner' | 'staff' | 'moderator' | 'creator';

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: TeamRole;
  status: 'invited' | 'active' | 'removed';
  two_step: boolean;
  backup_codes_left: number;
  last_sign_in_at: string | null;
  invite_expires_at: string | null;
  created_at: string;
}

export interface ActivityRow {
  id: number;
  at: string;
  actor_name: string | null;
  actor_role: TeamRole | null;
  category: 'sign_in' | 'team' | 'dares' | 'drafts' | 'reports' | 'users';
  action: string;
  summary: string;
  ok: boolean;
  ip: string | null;
  user_agent: string | null;
}

export type DayState = 'live' | 'scheduled' | 'ended' | 'ended_early' | 'empty' | 'none';

export interface ScheduleDay {
  date: string;
  today: boolean;
  state: DayState;
  dare_id: number | null;
  title: string | null;
  description: string | null;
  curated_content_id: number | null;
  verification_method: 'photo' | 'video' | null;
  joined: number;
  took: number;
}

export interface Draft {
  id: number;
  type: 'dare' | 'pact';
  title: string;
  description: string;
  category: string;
  status: 'draft' | 'approved' | 'rejected';
  source: 'ai_generated' | 'manual';
  created_at: string;
  updated_at: string;
  created_by_member_id: number | null;
  created_by_name: string | null;
  reviewed_by_name: string | null;
  review_note: string | null;
  mine: boolean;
  used_on: string | null;
}

export interface ReportItem {
  dare_id: number;
  title: string;
  description: string;
  creator_username: string | null;
  is_official: boolean;
  hidden: boolean;
  open_reports: number;
  reasons: Record<string, number>;
  notes: string[];
  first_reported_at: string;
  created_at: string | null;
  audience: string | null;
  recipients: number;
  accepted: number;
  reward_amount: number | null;
  /** Set when the report is about one person's proof in a dare to everyone, not the dare. */
  proof_by?: string | null;
  proof_media?: { url: string | null; type: string }[];
  proof_caption?: string | null;
  resolved_at: string | null;
}

export type Proof = 'photo' | 'video';

export interface PersonStatus {
  state: 'active' | 'suspended' | 'deleting' | 'deleted';
  until?: string | null;
  reason?: string | null;
  since?: string | null;
}

export interface Person {
  id: number;
  name: string;
  username: string;
  email: string;
  avatar_url: string | null;
  joined_at: string;
  last_seen_at: string | null;
  status: PersonStatus;
  reported_dares: number;
}

export interface PersonPage extends Person {
  stats: { live_pacts: number; circles: number; dares_sent: number; dares_done: number; streak_days: number };
  reports: { dare_id: number; title: string; created_at: string; reasons: Record<string, number>; count: number; outcome: string; resolved_by: string | null }[];
  history: { at: string; summary: string }[];
}

export interface Overview {
  today: string;
  places: {
    located_30d: number;
    countries: { code: string; people: number }[];
    cities: { city: string; region: string | null; country: string | null; people: number }[];
  };
  people: { signups_today: number; signups_7d: number; checked_in_today: number; with_live_pact: number; pacts_started_7d: number; circles_created_7d: number };
  dares: {
    dare_of_the_day: { title: string; joined: number; took: number; state: string } | null;
    sent_7d: number;
    accepted_share_7d: number | null;
    done_7d: number;
    rewards_marked_paid_7d: number;
  };
  attention: { open_reports: number; oldest_report_at: string | null; scam_reports: number; drafts_to_review: number; oldest_draft_at: string | null; empty_days_ahead: string[]; chat_reports?: number };
  series: { first_day: string; signups: number[]; check_ins: number[]; dares_sent: number[] };
}

type Sum = { count: number; amount: number };
export interface Money {
  days: number;
  between_people: { dare_rewards_marked_paid: Sum; dare_rewards_confirmed: Sum; paid_pacts: Sum; tips: Sum };
  disputes: { rewards_not_received: Sum; tips_not_received: Sum };
  circlepact: { revenue: number; commission: number; gst_on_commission: number; tcs_collected: number; tds_deducted: number; commission_rate: number | null };
}

export type ContentReason = 'fake_or_ai' | 'spam' | 'offensive' | 'harmful' | 'scam' | 'other';

export interface TakenDown {
  at: string;
  reason: ContentReason | null;
  reason_label: string;
  note: string | null;
}

/** A reported (or taken-down) pact or single moment. */
export interface Occasion {
  id: number;
  title: string;
  prompt: string;
  examples: string[];
  topic: string;
  opens_on: string;
  closes_on: string;
  pact_start: string | null;
  pact_days: number | null;
  status: 'draft' | 'live';
}

export type OccasionBody = Omit<Occasion, 'id' | 'status'>;

export interface ConsoleCircle {
  id: number;
  name: string;
  visibility: string;
  member_count: number;
  is_official: boolean;
  is_big: boolean;
  owner: { id: number; username: string | null } | null;
  created_at: string;
}

export interface ChatReportItem {
  message_id: number;
  body: string;
  deleted_by_writer: boolean;
  kind: 'text' | 'question' | 'moment';
  room: string;
  sent_at: string;
  hidden: boolean;
  removed: boolean;
  pact_id: number;
  pact_title: string | null;
  author: { id: number; username: string | null; name: string | null } | null;
  author_reported_messages: number;
  reports: number;
  reasons: Record<string, number>;
  first_reported_at: string | null;
  context: { id: number; username: string | null; body: string; sent_at: string }[];
}

/** A reported message between the two people on a dare. The body is the words as they were reported. */
export interface DareMessageReportItem extends Omit<ChatReportItem, 'kind' | 'room' | 'hidden' | 'removed' | 'pact_id' | 'pact_title'> {
  dare_id: number;
  dare_title: string | null;
}

export interface ContentItem {
  kind: 'pact' | 'moment' | 'text';
  id: number;
  pact_id: number;
  title: string;
  pact_title?: string | null;
  owner_username: string | null;
  where: string;
  started?: string | null;
  duration_days?: number | null;
  moments?: number;
  proof_type?: 'photo' | 'video';
  posted_at?: string | null;
  photos: string[];
  reports: number;
  reasons: Record<string, number>;
  notes: string[];
  first_reported_at: string | null;
  taken_down: TakenDown | null;
  resolved_at: string | null;
}

export type Audience = 'everyone' | 'active_30' | 'city';
export type AnnouncementLink = 'home' | 'dares' | 'discover' | 'today' | 'circles' | 'new_pact';

export interface Announcement {
  id: number;
  title: string;
  message: string;
  link: AnnouncementLink;
  audience: Audience;
  city: string | null;
  sent_by: string;
  created_at: string;
  in_app: number;
  pushed: number;
  skipped: number;
  opened: number;
}

export interface AudienceSize {
  people: number;
  in_app: number;
  push: number;
  skipped: number;
}

export interface SwitchRow {
  key: string;
  label: string;
  about: string;
  enabled: boolean;
  reason: string | null;
  changed_by: string | null;
  changed_at: string | null;
}

export interface Switches {
  switches: SwitchRow[];
  banner: { text: string | null; changed_by: string | null; changed_at: string | null };
}

export const consoleSession = {
  get: (): string | null => {
    try {
      return window.sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set: (token: string) => {
    try {
      window.sessionStorage.setItem(KEY, token);
    } catch {
      // Private mode without storage: the session lasts until the page reloads.
    }
  },
  clear: () => {
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

export type GrievanceKind = 'complaint' | 'access' | 'correction' | 'erasure' | 'consent' | 'nominee' | 'other';
export type GrievanceChannel = 'email' | 'in_app' | 'post' | 'phone' | 'other';
export type Grievance = {
  id: number;
  received_at: string;
  channel: GrievanceChannel;
  kind: GrievanceKind;
  kind_label: string;
  from_name: string | null;
  from_email: string | null;
  username: string | null;
  user_id: number | null;
  summary: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  outcome: string | null;
  notes: string | null;
  ack_due: string;
  resolve_due: string;
  legal_cap: string;
  ack_late: boolean;
  resolve_late: boolean;
  past_cap: boolean;
  status: 'new' | 'acknowledged' | 'resolved';
};

const client = axios.create({ baseURL: `${API_URL}/api/console`, headers: { 'Content-Type': 'application/json' } });

client.interceptors.request.use((config) => {
  const token = consoleSession.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Set by ConsoleFrame: asks for a fresh code and resolves true once it's accepted. */
let askForCode: (() => Promise<boolean>) | null = null;
export function setCodePrompt(prompt: (() => Promise<boolean>) | null) {
  askForCode = prompt;
}

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ detail?: string }>) => {
    const config = error.config as (AxiosRequestConfig & { _reauthed?: boolean }) | undefined;
    if (error.response?.status === 403 && error.response.data?.detail === 'reauth_required' && config && !config._reauthed && askForCode) {
      if (await askForCode()) {
        config._reauthed = true;
        return client.request(config);
      }
    }
    if (error.response?.status === 401 && consoleSession.get() && !config?.url?.startsWith('/auth/')) {
      consoleSession.clear();
      if (typeof window !== 'undefined') window.location.assign('/console/sign-in?expired=1');
    }
    return Promise.reject(error);
  },
);

export function errorText(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  const detail = (error as AxiosError<{ detail?: unknown }>)?.response?.data?.detail;
  if (typeof detail === 'string' && detail !== 'reauth_required') return detail;
  if (Array.isArray(detail)) return 'Check the details and try again.';
  return fallback;
}

export const consoleApi = {
  signIn: (email: string, password: string) => client.post<{ challenge: string }>('/auth/sign-in', { email, password }).then((r) => r.data),
  verify: (challenge: string, code: { code?: string; backup_code?: string }) =>
    client.post<{ token: string; member: TeamMember }>('/auth/verify', { challenge, ...code }).then((r) => r.data),
  reauth: (code: string) => client.post('/auth/reauth', { code }).then((r) => r.data),
  signOut: () => client.post('/auth/sign-out').then((r) => r.data),
  me: () => client.get<{ member: TeamMember; session_expires_at: string }>('/me').then((r) => r.data),

  setupInfo: (token: string) => client.get<{ name: string; email: string; role: TeamRole; step: 'password' | 'authenticator' }>(`/setup/${token}`).then((r) => r.data),
  setupPassword: (token: string, password: string) =>
    client.post<{ secret: string; otpauth_uri: string }>(`/setup/${token}/password`, { password }).then((r) => r.data),
  setupAuthenticator: (token: string, code: string) =>
    client.post<{ token: string; member: TeamMember; backup_codes: string[] }>(`/setup/${token}/authenticator`, { code }).then((r) => r.data),

  team: () => client.get<TeamMember[]>('/team').then((r) => r.data),
  invite: (body: { name: string; email: string; role: TeamRole }) =>
    client.post<{ member: TeamMember; invite_link: string; emailed: boolean }>('/team', body).then((r) => r.data),
  resend: (id: number) => client.post<{ member: TeamMember; invite_link: string; emailed: boolean }>(`/team/${id}/resend`).then((r) => r.data),
  changeRole: (id: number, role: TeamRole) => client.patch<TeamMember>(`/team/${id}`, { role }).then((r) => r.data),
  resetAccess: (id: number) => client.post<{ member: TeamMember; invite_link: string; emailed: boolean }>(`/team/${id}/reset`).then((r) => r.data),
  remove: (id: number) => client.delete(`/team/${id}`).then((r) => r.data),

  activity: (params: { category?: string; days?: number }) => client.get<ActivityRow[]>('/activity', { params }).then((r) => r.data),

  schedule: () => client.get<ScheduleDay[]>('/schedule').then((r) => r.data),
  scheduleDay: (body: { live_on: string; curated_content_id?: number; title?: string; description?: string; verification_method: Proof }) =>
    client.post('/dares/official', body).then((r) => r.data),
  swapDay: (dareId: number, body: { curated_content_id?: number; title?: string; description?: string; verification_method: Proof }) =>
    client.put(`/dares/${dareId}`, body).then((r) => r.data),
  clearDay: (dareId: number) => client.delete(`/dares/${dareId}`).then((r) => r.data),
  endEarly: (dareId: number) => client.post(`/dares/${dareId}/end`).then((r) => r.data),

  drafts: (status?: Draft['status']) => client.get<Draft[]>('/drafts', { params: { type: 'dare', ...(status ? { status } : {}) } }).then((r) => r.data),
  writeDraft: (body: { title: string; description: string; category: string }) =>
    client.post<Draft>('/drafts', { type: 'dare', source: 'manual', ...body }).then((r) => r.data),
  editDraft: (id: number, body: { title?: string; description?: string; category?: string }) => client.patch<Draft>(`/drafts/${id}`, body).then((r) => r.data),
  approve: (id: number) => client.post<Draft>(`/drafts/${id}/approve`).then((r) => r.data),
  reject: (id: number, reason: string) => client.post<Draft>(`/drafts/${id}/reject`, { reason }).then((r) => r.data),

  overview: () => client.get<Overview>('/overview').then((r) => r.data),
  findPeople: (q: string) => client.get<Person[]>('/users', { params: { q } }).then((r) => r.data),
  person: (id: number) => client.get<PersonPage>(`/users/${id}`).then((r) => r.data),
  suspend: (id: number, days: 1 | 7 | 30 | null, reason: string) => client.post<{ status: PersonStatus }>(`/users/${id}/suspend`, { days, reason }).then((r) => r.data),
  lift: (id: number) => client.post<{ status: PersonStatus }>(`/users/${id}/lift`).then((r) => r.data),
  money: (days: number) => client.get<Money>('/money', { params: { days } }).then((r) => r.data),

  reports: (status: 'open' | 'dismissed' | 'removed' = 'open') => client.get<ReportItem[]>('/reports', { params: { status } }).then((r) => r.data),
  dismissReports: (dareId: number) => client.post(`/reports/${dareId}/dismiss`).then((r) => r.data),
  removeReported: (dareId: number) => client.post(`/reports/${dareId}/remove`).then((r) => r.data),

  contentReports: (status: 'open' | 'dismissed' | 'taken_down' = 'open') =>
    client.get<ContentItem[]>('/content-reports', { params: { status } }).then((r) => r.data),
  dismissContent: (kind: ContentItem['kind'], id: number) => client.post(`/content/${kind}/${id}/dismiss`).then((r) => r.data),
  takeDown: (kind: ContentItem['kind'], id: number, reason: ContentReason, note: string) =>
    client.post(`/content/${kind}/${id}/take-down`, { reason, note: note.trim() || null }).then((r) => r.data),
  restore: (kind: ContentItem['kind'], id: number) => client.post(`/content/${kind}/${id}/restore`).then((r) => r.data),

  occasions: () => client.get<Occasion[]>('/occasions').then((r) => r.data),
  addOccasion: (body: OccasionBody) => client.post<Occasion>('/occasions', body).then((r) => r.data),
  editOccasion: (id: number, body: OccasionBody) => client.patch<Occasion>(`/occasions/${id}`, body).then((r) => r.data),
  occasionStatus: (id: number, status: Occasion['status']) => client.post<Occasion>(`/occasions/${id}/status`, { status }).then((r) => r.data),
  deleteOccasion: (id: number) => client.delete(`/occasions/${id}`).then((r) => r.data),

  circles: (q: string, official = false) => client.get<ConsoleCircle[]>('/circles', { params: { q, official } }).then((r) => r.data),
  setOfficial: (id: number, on: boolean) => client.post<ConsoleCircle>(`/circles/${id}/official`, { on }).then((r) => r.data),
  chatReports: (status: 'open' | 'dismissed' | 'removed' = 'open') =>
    client.get<ChatReportItem[]>('/chat-reports', { params: { status } }).then((r) => r.data),
  /** Reported messages between the two people on a dare. An API from before they existed has none. */
  dareMessageReports: (status: 'open' | 'dismissed' | 'removed' = 'open') =>
    client
      .get<DareMessageReportItem[]>('/dare-message-reports', { params: { status } })
      .then((r) => r.data)
      .catch((error) => {
        if (error?.response?.status === 404) return [];
        throw error;
      }),
  dismissDareMessage: (messageId: number) => client.post(`/dare-message-reports/${messageId}/dismiss`).then((r) => r.data),
  removeDareMessage: (messageId: number) => client.post(`/dare-message-reports/${messageId}/remove`).then((r) => r.data),
  dismissChat: (messageId: number) => client.post(`/chat-reports/${messageId}/dismiss`).then((r) => r.data),
  removeChat: (messageId: number, removeFromChat: boolean) =>
    client.post(`/chat-reports/${messageId}/remove`, { remove_from_chat: removeFromChat }).then((r) => r.data),

  grievances: (status: 'open' | 'resolved' | 'all' = 'open') => client.get<Grievance[]>('/grievances', { params: { status } }).then((r) => r.data),
  logGrievance: (body: { kind: GrievanceKind; channel: GrievanceChannel; received_at?: string; from_name?: string; from_email?: string; username?: string; summary: string }) =>
    client.post<Grievance>('/grievances', body).then((r) => r.data),
  acknowledgeGrievance: (id: number) => client.post<Grievance>(`/grievances/${id}/acknowledge`).then((r) => r.data),
  resolveGrievance: (id: number, outcome: string) => client.post<Grievance>(`/grievances/${id}/resolve`, { outcome }).then((r) => r.data),
  reopenGrievance: (id: number) => client.post<Grievance>(`/grievances/${id}/reopen`).then((r) => r.data),
  grievanceNotes: (id: number, notes: string) => client.patch<Grievance>(`/grievances/${id}`, { notes }).then((r) => r.data),
  grievancesCsv: () => client.get<Blob>('/grievances/export.csv', { responseType: 'blob' }).then((r) => r.data),

  announcements: () => client.get<Announcement[]>('/announcements').then((r) => r.data),
  audienceSize: (audience: Audience, city?: string) =>
    client.get<AudienceSize>('/announcements/audience', { params: { audience, ...(city ? { city } : {}) } }).then((r) => r.data),
  cities: () => client.get<{ city: string; country: string | null; people: number }[]>('/announcements/cities').then((r) => r.data),
  sendAnnouncement: (body: { title: string; message: string; link: AnnouncementLink; audience: Audience; city?: string }) =>
    client.post<Announcement>('/announcements', body).then((r) => r.data),

  switches: () => client.get<Switches>('/switches').then((r) => r.data),
  setSwitch: (key: string, enabled: boolean, reason: string, text?: string) =>
    client.put<Switches>(`/switches/${key}`, { enabled, reason, ...(text !== undefined ? { text } : {}) }).then((r) => r.data),
};
