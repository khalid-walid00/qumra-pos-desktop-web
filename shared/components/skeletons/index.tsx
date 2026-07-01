import type { CSSProperties } from "react";

interface BarSkeletonProps {
  width?: number | string;
  height?: number | string;
  rounded?: number;
  style?: CSSProperties;
}

export function BarSkeleton({
  width = "100%",
  height = 14,
  rounded = 6,
  style,
}: BarSkeletonProps) {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: rounded,
        background: "var(--color-ink-100)",
        ...style,
      }}
      className="skeleton-pulse"
      aria-hidden
    />
  );
}

export function CircleSkeleton({ size = 32 }: { size?: number }) {
  return <BarSkeleton width={size} height={size} rounded={999} />;
}
