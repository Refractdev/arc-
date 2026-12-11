/**
 * Body scroll lock with a counter.
 *
 * Several overlays can be mounted at once (details sheet opens the player, the
 * universe sheet opens details). Each one used to save and restore
 * `body.style.overflow` on its own, so the second overlay captured "hidden" as
 * the previous value and the page stayed locked after both closed. Counting the
 * locks makes the restore correct regardless of order.
 */

let locks = 0;
let previousOverflow = '';
let previousBodyOverflow = '';
let previousPaddingRight = '';

export function lockBodyScroll(): void {
  if (typeof document === 'undefined') return;

  if (locks === 0) {
    previousOverflow = document.documentElement.style.overflow;
    previousBodyOverflow = document.body.style.overflow;
    previousPaddingRight = document.body.style.paddingRight;

    // The root owns the scrollbar. Locking only the body left a classic
    // scrollbar (and its gutter) visible beside the sheet, so both are locked.
    // No padding compensation: the sheet is fixed and the shifted background
    // sits behind a 92% black overlay anyway.
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }

  locks += 1;
}

export function unlockBodyScroll(): void {
  if (typeof document === 'undefined' || locks === 0) return;

  locks -= 1;

  if (locks === 0) {
    document.documentElement.style.overflow = previousOverflow;
    document.body.style.overflow = previousBodyOverflow;
    document.body.style.paddingRight = previousPaddingRight;
  }
}
