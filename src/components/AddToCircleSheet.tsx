'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Plus } from 'lucide-react';
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { closeThenNavigate } from '@/hooks/useBackToClose';
import { circleInitials } from '@/lib/circleInitials';
import { useCircles } from '@/hooks/useCircles';
import { useInviteUserToCircle, usePendingCircleInvites } from '@/hooks/useCircleMutations';

interface AddToCircleSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId: number;
  targetName: string;
}

/**
 * Add someone to a circle: your circles first, each with Invite, then a new circle with them.
 */
function CircleRow({ circle, targetUserId }: { circle: any; targetUserId: number }) {
  const invite = useInviteUserToCircle(circle.id);
  // Already asked (now or earlier) stays "Invited", so the same person can't be invited twice.
  const { data: invitedIds = [] } = usePendingCircleInvites(circle.id);
  const added = invitedIds.includes(targetUserId);

  const handleAdd = () => {
    if (invite.isPending || added) return;
    // Errors get their toast inside useInviteUserToCircle.
    invite.mutate({ userId: targetUserId });
  };

  return (
    <div className="flex min-h-[62px] items-center gap-3 px-3.5 py-2.5">
      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FBE3E2] text-[16px]" aria-hidden="true">
        {circle.icon_emoji || circleInitials(circle.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold leading-snug">{circle.name}</span>
        <span className="block truncate text-[12.5px] text-[var(--muted)]">{circle.member_count === 1 ? '1 member' : `${circle.member_count ?? 0} members`}</span>
      </span>
      {added ? (
        <span className="flex h-11 shrink-0 items-center gap-1.5 px-2 text-[13px] font-bold text-[var(--muted)]">
          <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          Invited
        </span>
      ) : (
        <button type="button" onClick={handleAdd} disabled={invite.isPending} aria-label={`Invite to ${circle.name}`} className="h-11 shrink-0 rounded-full bg-[#E9EEF8] px-4 text-[13px] font-bold text-[var(--pacts-ink)] disabled:opacity-60">
          {invite.isPending ? 'Sending' : 'Invite'}
        </button>
      )}
    </div>
  );
}

export default function AddToCircleSheet({ isOpen, onClose, targetUserId, targetName }: AddToCircleSheetProps) {
  const router = useRouter();
  const circlesQuery = useCircles();
  const myCircles: any[] = circlesQuery.data || [];
  const first = targetName.split(' ')[0] || targetName;

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      label={`Add ${first} to a circle`}
      footer={
        <SheetButton tone="quiet" onClick={() => closeThenNavigate(onClose, () => router.push(`/circles/create?inviteUserId=${targetUserId}`))}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
          New circle with {first}
        </SheetButton>
      }
    >
      <SheetTitle sub={myCircles.length ? `${first} gets an invite to join.` : undefined}>Add {first} to a circle</SheetTitle>
      {circlesQuery.isLoading ? (
        <span className="pact-shimmer block h-[124px] rounded-[20px]" aria-busy="true" />
      ) : myCircles.length === 0 ? (
        <p className="px-1 text-[13.5px] text-[var(--muted)]">You&apos;re not in any circles yet. Start one together.</p>
      ) : (
        <SheetGroup>
          {myCircles.map((circle: any) => (
            <CircleRow key={circle.id} circle={circle} targetUserId={targetUserId} />
          ))}
        </SheetGroup>
      )}
    </Sheet>
  );
}
