'use client';

import CircleInviteTicket from '@/components/circles/CircleInviteTicket';
import { useMyCircleInvites, useAcceptCircleInvite, useDeclineCircleInvite } from '@/hooks/useCircleInvites';

/**
 * Recipient-side counterpart to the "Search for someone" invite tab in
 * InviteMembersModal. Backed by GET /api/users/me/circle-invites, which
 * returns flat records (circle_id, invited_by_user_id) enriched by
 * useMyCircleInvites into { ...invite, circle, inviter }. If the list
 * endpoint isn't deployed, useMyCircleInvites swallows a 404 into an empty
 * list, so this renders nothing rather than a broken state.
 */
export default function PendingCircleInvites() {
  const { data: invites, isLoading } = useMyCircleInvites();
  const acceptMutation = useAcceptCircleInvite();
  const declineMutation = useDeclineCircleInvite();

  const list = (invites || []) as any[];

  if (isLoading || list.length === 0) return null;

  return (
    <div role="region" aria-label="Circle invitations" className="flex flex-col gap-3 border-b border-[var(--edge)] p-3">
      {list.map((invite: any) => {
        const mine = (mutation: { isPending: boolean; variables?: { inviteId: number } }) => mutation.isPending && mutation.variables?.inviteId === invite.id;
        const answer = { circleId: invite.circle_id, inviteId: invite.id };
        return (
          <CircleInviteTicket
            key={invite.id}
            inviterName={invite.inviter?.full_name || invite.inviter?.username || 'Someone'}
            inviterUsername={invite.inviter?.username}
            inviterAvatarUrl={invite.inviter?.avatar_url}
            circleName={invite.circle?.name || 'a circle'}
            circlePhotoUrl={invite.circle?.photo_url}
            message={invite.message}
            busy={mine(acceptMutation) ? 'accept' : mine(declineMutation) ? 'decline' : null}
            onAccept={() => acceptMutation.mutate(answer)}
            onDecline={() => declineMutation.mutate(answer)}
          />
        );
      })}
    </div>
  );
}
