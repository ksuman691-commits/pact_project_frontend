'use client';

import React from 'react';
import NewPactFlow from '@/components/new-pact/NewPactFlow';
import { useBackToClose } from '@/hooks/useBackToClose';

interface CreatePactFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Full-screen New pact (Say it → Who → Day 1) for the Feed and top-nav entry points.
 * The phone's back button closes it (it used to leave the page, and from Home that
 * closed the app). The /pacts/create page is a real page and doesn't use this.
 */
export default function CreatePactFlowModal({ isOpen, onClose }: CreatePactFlowModalProps) {
  useBackToClose(isOpen, onClose);
  if (!isOpen) return null;

  return <NewPactFlow onExit={onClose} />;
}
