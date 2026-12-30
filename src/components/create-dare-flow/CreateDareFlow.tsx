'use client';

import React, { useEffect, useRef, useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { closeThenNavigate } from '@/hooks/useBackToClose';
import { CreateDareFlowProvider, useCreateDareFlow } from '@/context/CreateDareFlowContext';
import FlowHero from '@/components/flow/FlowHero';
import WithPeople from '@/components/flow/WithPeople';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useUser } from '@/hooks/useUserQueries';
import { DARE_STEP_LABEL } from '@/lib/createDareFlow/steps';
import DarePreviewTile from './DarePreviewTile';
import DareWriteCard from './DareWriteCard';
import TitleStep from './TitleStep';
import RecipientsStep from './RecipientsStep';
import TermsStep from './TermsStep';
import SuccessStep from './SuccessStep';

interface CreateDareFlowProps {
  onExit: () => void;
  /** Pre-attached recipient (arriving from a specific user's "Dare [Name]" CTA) — skips the visibility/recipient-picker steps and shows them as already-added. */
  initialRecipientId?: number | null;
}

function StepRouter({ onExit }: { onExit: () => void }) {
  const { currentStep, draft, stepIndex, resolvedSteps, canGoBack, goBack, goToCard } = useCreateDareFlow();
  const [confirmExit, setConfirmExit] = useState(false);
  // Closing with typed details used to throw them away silently. Ask first when there is something to lose.
  const typedSomething =
    currentStep !== 'success' &&
    Boolean(draft.title?.trim() || draft.description?.trim() || (!draft.recipientPreset && draft.recipients?.length));
  // From someone's profile they're picked from the start. Otherwise the card names them while you
  // write, and their faces come in on the last step.
  const showPeople = draft.recipients.length > 0 && (draft.recipientPreset || currentStep === 'terms');
  // From a profile only the id is known at first.
  const presetId = draft.recipientPreset ? draft.recipients[0]?.id ?? 0 : 0;
  const preset = useUser(presetId);
  const presetUser = preset.data?.data as { full_name?: string; username?: string; avatar_url?: string | null; on_fire?: boolean | null } | undefined;
  const people = !presetId ? draft.recipients : presetUser ? [{ ...presetUser, id: presetId }] : preset.isError ? draft.recipients : null;
  // On the What step the card is what you write on, so it takes the whole top. The page ends above
  // the keyboard there, which keeps the writing and Next in view.
  const writing = currentStep === 'title';
  const { inset } = useKeyboardInset(writing);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    page.current?.scrollTo(0, 0);
  }, [currentStep]);
  const requestExit = () => (typedSomething ? setConfirmExit(true) : onExit());

  return (
    <>
    {currentStep === 'success' ? (
      <SuccessStep onDone={onExit} />
    ) : (
      <div ref={page} className="fixed inset-0 z-10 flex flex-col overflow-y-auto bg-[var(--paper)] text-[var(--ink)] !transition-none" style={writing && inset ? { bottom: inset, boxShadow: `0 ${inset}px 0 var(--paper)` } : undefined}>
        <FlowHero
          tone="dare"
          steps={resolvedSteps.filter((s) => s !== 'success').map((s) => DARE_STEP_LABEL[s as keyof typeof DARE_STEP_LABEL])}
          current={stepIndex}
          onBack={canGoBack ? goBack : undefined}
          onExit={requestExit}
          fill={writing}
          smallMark={currentStep === 'recipients' || Boolean(showPeople)}
          people={showPeople && <WithPeople tone="dare" title={(names) => `You dare ${names}`} sub={draft.recipients.length > 1 ? 'They each get it when you send it.' : 'They get it when you send it.'} people={people} />}
        >
          {currentStep === 'recipients' ? (
            <div className="mx-auto w-full max-w-md px-1 pb-1">
              <h2 className="text-[26px] font-bold leading-[1.05] tracking-[-0.0175em] text-balance">Who&apos;s brave enough to accept your dare?</h2>
              <p className="mt-1.5 text-[13.5px] font-medium">They do it once and send proof. Pick who, then write it.</p>
            </div>
          ) : writing ? (
            <DareWriteCard typing={inset > 0} withPeople={Boolean(showPeople)} />
          ) : (
            <DarePreviewTile draft={draft} named={!showPeople} onEdit={goToCard} />
          )}
        </FlowHero>
        <div key={currentStep} className={writing ? 'contents' : 'mx-auto flex w-full max-w-md flex-1 flex-col'}>
          {currentStep === 'title' && <TitleStep />}
          {currentStep === 'recipients' && <RecipientsStep />}
          {currentStep === 'terms' && <TermsStep />}
        </div>
      </div>
    )}
    <ConfirmModal
      isOpen={confirmExit}
      onClose={() => setConfirmExit(false)}
      onConfirm={() => {
        closeThenNavigate(() => setConfirmExit(false), onExit);
      }}
      title="Discard this dare?"
      description="What you've typed will be lost."
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      destructive
    />
    </>
  );
}

export default function CreateDareFlow({ onExit, initialRecipientId }: CreateDareFlowProps) {
  return (
    <CreateDareFlowProvider initialRecipientId={initialRecipientId}>
      <StepRouter onExit={onExit} />
    </CreateDareFlowProvider>
  );
}
