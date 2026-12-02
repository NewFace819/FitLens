export function buildClockwiseStadiumPath(
  cx: number,
  cy: number,
  straightHalf: number,
  r: number,
): string {
  const rightX = cx + straightHalf;
  const leftX = cx - straightHalf;
  const topY = cy - r;
  const botY = cy + r;
  return [
    `M ${cx.toFixed(2)} ${topY.toFixed(2)}`,
    `L ${rightX.toFixed(2)} ${topY.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${rightX.toFixed(2)} ${botY.toFixed(2)}`,
    `L ${leftX.toFixed(2)} ${botY.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${leftX.toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');
}
