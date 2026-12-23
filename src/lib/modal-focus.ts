// Keep focus inside the overlay while leaving the page's existing inert regions intact.
export function containModalFocus(dialog: HTMLElement) {
  const trigger = document.activeElement;
  const controls = () =>
    Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href],button,input,textarea,select,[tabindex]'
      )
    ).filter(
      (el) =>
        el.tabIndex >= 0 &&
        !el.matches(':disabled') &&
        el.getClientRects().length &&
        getComputedStyle(el).visibility === 'visible'
    );
  const focusFirst = () =>
    (controls()[0] ?? dialog).focus({ preventScroll: true });
  const onFocus = (event: FocusEvent) => {
    if (event.target instanceof Node && !dialog.contains(event.target))
      focusFirst();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const items = controls();
    const index = items.findIndex((el) => el === document.activeElement);
    if (
      index < 0 ||
      (event.shiftKey ? index === 0 : index === items.length - 1)
    ) {
      event.preventDefault();
      (items.at(event.shiftKey ? -1 : 0) ?? dialog).focus({
        preventScroll: true,
      });
    }
  };
  document.addEventListener('focusin', onFocus);
  dialog.addEventListener('keydown', onKey);
  focusFirst();
  return () => {
    document.removeEventListener('focusin', onFocus);
    dialog.removeEventListener('keydown', onKey);
    if (trigger instanceof HTMLElement && trigger.isConnected)
      trigger.focus({ preventScroll: true });
  };
}
