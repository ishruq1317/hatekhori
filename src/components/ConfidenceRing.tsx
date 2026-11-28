interface Props {
  /** 0..1 smoothed match confidence */
  conf: number;
  /** 0..1 hold progress */
  progress: number;
  success?: boolean;
  label: string;
}

/** Visual-only match meter; the same information is announced to screen readers elsewhere. */
export function ConfidenceRing({ conf, progress, success, label }: Props) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className={`relative grid size-28 place-items-center ${success ? "pop" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="var(--surface)"
          fillOpacity={0.88}
          stroke="var(--line)"
          strokeWidth="8"
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={success ? "var(--ok)" : "var(--accent)"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${c * Math.max(progress, 0.001)} ${c}`}
          style={{ transition: "stroke-dasharray 120ms linear" }}
        />
      </svg>
      <div className="relative text-center leading-none">
        <div className="text-2xl font-bold tabular-nums">{Math.round(conf * 100)}%</div>
        <div className="mt-1 text-[0.7rem] font-semibold uppercase tracking-wider text-ink-2">{label}</div>
      </div>
    </div>
  );
}
