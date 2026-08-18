export function StatusPill({ tone = 'idle', children }) {
  return <span className={`pill tone-${tone}`}>{children}</span>;
}

export function Meter({ value, threshold, label }) {
  const pass = value >= threshold;
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <strong className={pass ? 'ok' : 'warn'}>{value}%</strong>
      </div>
      <div className="meter-track">
        <div className={`meter-fill ${pass ? 'ok' : 'warn'}`} style={{ width: `${Math.min(100, value)}%` }} />
        <div className="meter-threshold" style={{ left: `${threshold}%` }} title={`Threshold ${threshold}%`} />
      </div>
    </div>
  );
}
