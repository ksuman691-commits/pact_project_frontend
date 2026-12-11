import api from '@/services/api'

export interface DayNote {
  id: number
  day_number: number
  text: string
  user_id: number
  name: string | null
  username: string | null
  updated_at: string
}

/** Notes on days with no moment ("Fever. Back tomorrow."). Never count as a post. */
export const dayNoteService = {
  list: async (pactId: number) => (await api.get(`/api/pacts/${pactId}/day-notes`)).data as DayNote[],
  save: async (pactId: number, day: number, text: string) => (await api.put(`/api/pacts/${pactId}/day-notes/${day}`, { text })).data as DayNote,
  remove: async (pactId: number, day: number) => (await api.delete(`/api/pacts/${pactId}/day-notes/${day}`)).data,
}
