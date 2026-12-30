'use client'

import { useQueryClient } from '@tanstack/react-query'
import TextPostSheet from './TextPostSheet'
import { storyKeys } from '@/hooks/useStories'
import type { Per } from '@/lib/finishRule'
import { slot } from '@/lib/pactWhen'
import { editPendingMoment } from '@/lib/pendingMoments'
import { queryKeys } from '@/lib/queryKeys'
import api from '@/services/api'

/** What was posted with a photo or video, as it is now. */
export interface NoteTarget {
  proofId: number
  note: string
  gif: string | null
  day?: number | null
}

/** The note's usual limit, the same as when posting (StoryCaptureSheet). */
const NOTE_MAX = 120

/** Change the words or GIF on your own photo or video. The photo stays: it is the proof for its day. */
export default function EditNoteSheet({ pactId, target, per = false, layer, onClose }: { pactId: number; target: NoteTarget; per?: Per; layer?: 'normal' | 'top'; onClose: () => void }) {
  const queryClient = useQueryClient()
  return (
    <TextPostSheet
      pactId={pactId}
      when={[target.day != null ? slot(target.day, per) : null, 'The photo or video stays'].filter(Boolean).join(' · ')}
      layer={layer}
      onClose={onClose}
      edit={{
        title: target.note ? 'Edit note' : 'Add a note',
        text: target.note,
        gif: target.gif,
        max: NOTE_MAX,
        canBeEmpty: true,
        placeholder: 'Say something about it',
        emptyHint: 'Saving this empty takes your note out of the comments, with any replies to it.',
        save: async ({ text, gif }) => {
          await api.patch(`/api/pacts/${pactId}/proofs/${target.proofId}`, { caption: text || null, gif })
          editPendingMoment(target.proofId, { caption: text, gif })
          void queryClient.invalidateQueries({ queryKey: storyKeys.all })
          void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all })
        },
      }}
    />
  )
}
