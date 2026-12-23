import { useEffect, useState } from 'react';

export interface KeyboardViewportState {
  viewportHeight: number;
  viewportTop: number;
  keyboardInset: number;
  isKeyboardOpen: boolean;
  isInputFocused: boolean;
}

function isEditableElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'hidden'].includes(type);
  }
  return el.isContentEditable;
}

export function scrollElementAboveKeyboard(el: HTMLElement | null) {
  if (!el) return;
  try {
    const vv = window.visualViewport;
    const visibleTop = (vv?.offsetTop ?? 0) + 12;
    const visibleBottom = (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight) - 16;
    const rect = el.getBoundingClientRect();

    if (rect.top < visibleTop || rect.bottom > visibleBottom) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  } catch {
    // Ignore scroll errors on detached nodes
  }
}

export function useKeyboardViewport(): KeyboardViewportState {
  const [state, setState] = useState<KeyboardViewportState>(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const vh = vv ? vv.height : typeof window !== 'undefined' ? window.innerHeight : 800;
    const vt = vv ? vv.offsetTop : 0;
    return {
      viewportHeight: vh,
      viewportTop: vt,
      keyboardInset: 0,
      isKeyboardOpen: false,
      isInputFocused: false,
    };
  });

  useEffect(() => {
    let baselineHeight = window.innerHeight;

    const update = () => {
      const vv = window.visualViewport;
      const vh = vv ? vv.height : window.innerHeight;
      const vt = vv ? vv.offsetTop : 0;
      if (window.innerHeight > baselineHeight) {
        baselineHeight = window.innerHeight;
      }
      const diffFromLayout = Math.max(0, window.innerHeight - vh - vt);
      const diffFromBaseline = Math.max(0, baselineHeight - vh);
      const keyboardInset = Math.max(diffFromLayout, diffFromBaseline);
      const focused = isEditableElement(document.activeElement);
      const isKeyboardOpen = keyboardInset > 110 || (focused && diffFromLayout > 60);

      setState({
        viewportHeight: vh,
        viewportTop: vt,
        keyboardInset,
        isKeyboardOpen,
        isInputFocused: focused,
      });
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (!isEditableElement(target)) return;
      update();
      window.setTimeout(() => {
        update();
        scrollElementAboveKeyboard(target);
      }, 90);
      window.setTimeout(() => {
        update();
        scrollElementAboveKeyboard(target);
      }, 260);
      window.setTimeout(() => {
        update();
        scrollElementAboveKeyboard(target);
      }, 450);
    };

    const handleFocusOut = () => {
      window.setTimeout(update, 80);
    };

    const handleInput = (e: Event) => {
      const target = e.target as Element | null;
      if (isEditableElement(target)) {
        scrollElementAboveKeyboard(target);
      }
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('input', handleInput);

    update();

    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('input', handleInput);
    };
  }, []);

  return state;
}
