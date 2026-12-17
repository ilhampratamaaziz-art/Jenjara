/**
 * Maps a viewport pointer X coordinate inside a chart plot container to the
 * nearest sequential category index `[0, categoryCount - 1]`.
 * Clamps cleanly at both edges so hovering between columns never falls back
 * to a default/last month.
 */
export function resolveChartCategoryIndex(
  clientX: number,
  rectLeft: number,
  rectWidth: number,
  categoryCount: number,
): number {
  if (categoryCount <= 1 || rectWidth <= 0) {
    return 0;
  }
  const relativeX = clientX - rectLeft;
  const clampedRatio = Math.min(0.999999, Math.max(0, relativeX / rectWidth));
  return Math.floor(clampedRatio * categoryCount);
}
