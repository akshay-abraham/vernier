// Uniform scale preserves the proportions of photos and dialog text.
export function cardTransform(source: Element | null, target: Element) {
  if (
    !source?.isConnected ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return null;
  const from = source.getBoundingClientRect();
  if (
    !from.width ||
    !from.height ||
    from.bottom <= 0 ||
    from.top >= innerHeight ||
    from.left >= innerWidth ||
    from.right <= 0
  )
    return null;
  const to = target.getBoundingClientRect();
  if (!to.width || !to.height) return null;
  const dx = from.left - to.left + (from.width - to.width) / 2;
  const dy = from.top - to.top + (from.height - to.height) / 2;
  const scale = Math.min(1, from.width / to.width, from.height / to.height);
  return (progress: number) => {
    const remaining = 1 - progress;
    return `translate3d(${dx * remaining}px, ${dy * remaining}px, 0) scale(${1 - (1 - scale) * remaining})`;
  };
}
