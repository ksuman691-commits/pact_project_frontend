'use client';

import React from 'react';
import { useCreateDareFlow } from '@/context/CreateDareFlowContext';
import { FlowFooter } from '@/components/flow/FlowHero';

/** What: the way on, under the card the dare is written on (DareWriteCard). */
export default function TitleStep() {
  const { draft, goNext } = useCreateDareFlow();

  return (
    <FlowFooter>
      <button
        type="button"
        onClick={goNext}
        disabled={!draft.title.trim()}
        className="mx-auto block h-[54px] w-full max-w-md rounded-full bg-[var(--navy)] text-[14.5px] font-bold text-[var(--dare)] transition active:scale-[0.98] disabled:bg-[#E3E6EB] disabled:text-[var(--muted)]"
      >
        Next: send
      </button>
    </FlowFooter>
  );
}
