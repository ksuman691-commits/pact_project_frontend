'use client';

import React from 'react';
import Sheet, { SheetButton, SheetTitle } from '@/components/ui/Sheet';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red, for deleting, leaving, blocking. */
  destructive?: boolean;
  loading?: boolean;
}

/**
 * "Are you sure?", as a sheet over whatever asked. It used to be a card at z-50, so asked from a
 * menu (z-70) it opened behind it and the first tap only closed the menu.
 */
export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
}: ConfirmModalProps) {
  return (
    <Sheet open={isOpen} onClose={onClose} label={title} layer="top" locked={loading}>
      <SheetTitle sub={description}>{title}</SheetTitle>
      <div className="flex flex-col gap-2">
        <SheetButton tone={destructive ? 'danger' : 'primary'} onClick={onConfirm} disabled={loading}>
          {loading ? 'One moment…' : confirmLabel}
        </SheetButton>
        <SheetButton tone="quiet" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </SheetButton>
      </div>
    </Sheet>
  );
}
