type ZeroBarProps = { x?: number; y?: number; width?: number; height?: number; value?: number | string; fill?: string };

/** Keeps a 2px baseline tick for a recorded zero while the underlying value stays 0. */
export function ZeroBaselineBar(props: ZeroBarProps) {
  const { x = 0, y = 0, width = 0, height = 0, value, fill } = props;
  if (Number(value) !== 0) return <rect x={x} y={y} width={width} height={height} fill={fill} />;
  return <rect x={x} y={y - 2} width={width} height={2} fill={fill} />;
}

/** Horizontal counterpart for charts whose categories run along the Y axis. */
export function ZeroBaselineHorizontalBar(props: ZeroBarProps) {
  const { x = 0, y = 0, width = 0, height = 0, value, fill } = props;
  if (Number(value) !== 0) return <rect x={x} y={y} width={width} height={height} fill={fill} />;
  return <rect x={x - 2} y={y} width={2} height={height} fill={fill} />;
}
