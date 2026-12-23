import React from 'react';
import { useKeyboardViewport } from '../hooks/useKeyboardViewport';

interface KeyboardSafeModalProps {
  open: boolean;
  maxWidthClass?: string;
  backdropClassName?: string;
  cardClassName?: string;
  children: React.ReactNode;
}

/**
 * Keyboard-aware modal overlay anchored to the active visualViewport.
 * Never pins inputs behind the mobile software keyboard; keeps active fields visible live.
 */
export function KeyboardSafeModal({
  open,
  maxWidthClass = 'sm:max-w-md',
  backdropClassName = 'bg-black/50 backdrop-blur-sm',
  cardClassName = '',
  children,
}: KeyboardSafeModalProps) {
  const { viewportHeight, viewportTop, isKeyboardOpen } = useKeyboardViewport();

  if (!open) return null;

  const maxCardHeight = Math.max(220, Math.round(viewportHeight - 16));

  return (
    <div
      style={{
        top: `${viewportTop}px`,
        height: `${viewportHeight}px`,
      }}
      className={`fixed left-0 right-0 z-50 flex ${
        isKeyboardOpen ? 'items-start pt-2' : 'items-center'
      } justify-center p-2.5 sm:p-4 overflow-y-auto ${backdropClassName}`}
    >
      <div
        style={{ maxHeight: `${maxCardHeight}px` }}
        className={`w-full ${maxWidthClass} rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-2xl overflow-y-auto ${cardClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
