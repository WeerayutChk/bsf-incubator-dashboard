import { useEffect } from 'react';

let lockCount = 0;
let prevBodyOverflow = '';
let prevHtmlOverflow = '';
let prevBodyOverscroll = '';
let prevHtmlOverscroll = '';
let prevBodyPaddingRight = '';

function hasScrollableModalAncestor(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  let el: Element | null = target;
  while (el && el !== document.body) {
    if (el.hasAttribute('data-modal-scroll')) {
      return el.scrollHeight > el.clientHeight + 1;
    }
    el = el.parentElement;
  }
  return false;
}

function handleTouchMove(e: TouchEvent) {
  if (!hasScrollableModalAncestor(e.target)) {
    e.preventDefault();
  }
}

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    if (lockCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      prevHtmlOverflow = document.documentElement.style.overflow;
      prevBodyOverscroll = document.body.style.overscrollBehavior;
      prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
      prevBodyPaddingRight = document.body.style.paddingRight;

      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }

      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';
      document.documentElement.style.overscrollBehavior = 'none';
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overscrollBehavior = prevBodyOverscroll;
        document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
        document.body.style.paddingRight = prevBodyPaddingRight;
        document.removeEventListener('touchmove', handleTouchMove);
      }
    };
  }, [locked]);
}
