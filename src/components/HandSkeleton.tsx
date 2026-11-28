import { FINGERS, type Finger } from "../ml/coach";
import { CHAINS, type Vec3 } from "../ml/features";

interface Props {
  /** Canonical landmarks (wrist origin, palm length 1, raw-camera right-hand frame). */
  points: Vec3[];
  /** Show as the learner sees themself in the mirrored camera preview. */
  mirror?: boolean;
  highlight?: Finger[];
  size?: number;
  label: string;
  animate?: boolean;
  className?: string;
}

/** Chalk-stroke drawing of a hand skeleton (used for reference signs, quiz cards and Text → Sign). */
export function HandSkeleton({
  points,
  mirror = true,
  highlight = [],
  size = 220,
  label,
  animate,
  className,
}: Props) {
  const pts = points.map(([x, y]) => [mirror ? -x : x, y] as const);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const pad = span * 0.18;
  const vb = `${(minX + maxX) / 2 - span / 2 - pad} ${(minY + maxY) / 2 - span / 2 - pad} ${span + 2 * pad} ${span + 2 * pad}`;
  const sw = span * 0.045;

  return (
    <svg
      viewBox={vb}
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={`${animate ? "chalk-draw" : ""} ${className ?? ""}`}
    >
      {/* palm outline */}
      <path
        d={`M${[0, 1, 5, 9, 13, 17, 0].map((i) => `${pts[i][0]},${pts[i][1]}`).join(" L")}`}
        fill="color-mix(in oklab, var(--chalk) 7%, transparent)"
        stroke="var(--chalk)"
        strokeOpacity={0.55}
        strokeWidth={sw * 0.7}
        strokeLinejoin="round"
        pathLength={1}
      />
      {CHAINS.map((chain, fi) => {
        const hot = highlight.includes(FINGERS[fi]);
        const seg = fi === 0 ? chain : chain.slice(1); // fingers start at their knuckle; thumb from wrist
        return (
          <path
            key={FINGERS[fi]}
            d={`M${seg.map((i) => `${pts[i][0]},${pts[i][1]}`).join(" L")}`}
            fill="none"
            stroke={hot ? "var(--warn)" : "var(--chalk)"}
            strokeWidth={hot ? sw * 1.35 : sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
          />
        );
      })}
      {pts.map((p, i) => (
        <circle
          // biome-ignore lint/suspicious/noArrayIndexKey: landmark index is the identity
          key={i}
          cx={p[0]}
          cy={p[1]}
          r={[4, 8, 12, 16, 20].includes(i) ? sw * 0.95 : sw * 0.6}
          fill={[4, 8, 12, 16, 20].includes(i) ? "var(--accent)" : "var(--chalk)"}
        />
      ))}
    </svg>
  );
}
