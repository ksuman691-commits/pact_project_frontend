'use client';

import { Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { SettingsButton } from '@/components/profile/SettingsGroup';
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { useCheerDare } from '@/hooks/useDareMutations';
import { DARE_CHEERS } from '@/lib/dareCheers';

/** Cheer on the person doing your dare: a tap on a line sends it. Once per dare. */
export default function CheerSheet({ open, onClose, dareId, title, name }: { open: boolean; onClose: () => void; dareId: number; title: string; name: string }) {
  const cheer = useCheerDare();
  return (
    <Sheet open={open} onClose={onClose} label={`Cheer ${name} on`} locked={cheer.isPending}>
      <SheetTitle sub={title}>Cheer {name} on</SheetTitle>
      <SheetGroup note={`Tap one to send it. ${name} sees it on the dare. One cheer per dare.`}>
        {DARE_CHEERS.map(({ line, text }) => (
          <SettingsButton
            key={line}
            icon={<Send className="size-4" aria-hidden="true" />}
            title={text}
            onClick={() => {
              if (cheer.isPending) return;
              cheer.mutate(
                { dareId, line },
                {
                  onSuccess: () => {
                    toast.success(`Sent to ${name}`);
                    onClose();
                  },
                },
              );
            }}
          />
        ))}
      </SheetGroup>
    </Sheet>
  );
}
