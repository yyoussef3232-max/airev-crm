import { useState, useEffect, useRef, useCallback } from "react";
import { font, mono, p, chart } from "../theme";
import {
  RANGE_PRESETS,
  useAnalytics,
  useBreakdown,
  useEventNames,
  useFunnel,
  useGrowth,
  useLiveEvents,
  useUserDetail,
  useUsers,
} from "./useAnalyticsData";

function compact(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + "K";
  return String(v);
}

function bucketLabel(date, granularity) {
  const d = new Date(date);
  if (granularity === "hour") {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function niceStep(rough) {
  const pow = Math.pow(10, Math.floor(Math.log10(rough || 1)));
  const unit = rough / pow;
  if (unit <= 1) return pow;
  if (unit <= 2) return 2 * pow;
  if (unit <= 5) return 5 * pow;
  return 10 * pow;
}

function useMeasure() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const cardStyle = {
  background: p.surface,
  border: `1px solid ${p.border}`,
  borderRadius: 12,
  padding: "18px 20px",
};

const cardTitleStyle = {
  fontSize: 11,
  fontWeight: 700,
  color: p.textDim,
  letterSpacing: 0.6,
  textTransform: "uppercase",
  fontFamily: font,
};

export function StatTile({ label, value, sub }) {
  return (
    <div style={{ ...cardStyle, padding: "14px 16px" }}>
      <div style={{ ...cardTitleStyle, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: p.text, fontFamily: font }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: p.textDim, fontFamily: font, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Delta({ current, previous, vs }) {
  const cur = Number(current);
  const prev = Number(previous);
  if (!prev) return <span style={{ fontSize: 11, color: p.textDim, fontFamily: font }}>vs {vs}: —</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span style={{ fontSize: 11, fontFamily: font, color: up ? "#0CA30C" : p.danger, fontWeight: 600 }}>
      {up ? "▲" : "▼"} {Math.abs(pct)}%
      <span style={{ color: p.textDim, fontWeight: 400 }}> vs {vs}</span>
    </span>
  );
}

export function GrowthTiles({ active }) {
  const stickiness =
    active && Number(active.mau) > 0 ? Math.round((Number(active.dau) / Number(active.mau)) * 100) + "%" : "—";
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
      <StatTile
        label="Daily active users"
        value={active ? compact(active.dau) : "—"}
        sub={active && <Delta current={active.dau} previous={active.prev_dau} vs="yesterday" />}
      />
      <StatTile
        label="Weekly active users"
        value={active ? compact(active.wau) : "—"}
        sub={active && <Delta current={active.wau} previous={active.prev_wau} vs="prior week" />}
      />
      <StatTile
        label="Monthly active users"
        value={active ? compact(active.mau) : "—"}
        sub={active && <Delta current={active.mau} previous={active.prev_mau} vs="prior month" />}
      />
      <StatTile label="Stickiness (DAU/MAU)" value={stickiness} sub="How often monthly users return daily" />
    </div>
  );
}

export function RetentionGrid({ rows }) {
  const byCohort = new Map();
  for (const r of rows) {
    if (!byCohort.has(r.cohort_week)) {
      byCohort.set(r.cohort_week, { size: Number(r.cohort_size), offsets: new Map() });
    }
    byCohort.get(r.cohort_week).offsets.set(Number(r.week_offset), Number(r.active_users));
  }
  const cohorts = [...byCohort.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const maxOffset = Math.max(0, ...rows.map((r) => Number(r.week_offset)));
  const cellW = 52;

  if (cohorts.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: "center", fontSize: 12, color: p.textDim, fontFamily: font }}>
        Retention appears once users have been active across multiple weeks.
      </div>
    );
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 2, fontFamily: font, fontSize: 11 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "4px 10px 4px 0", color: p.textDim, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>Cohort</th>
            <th style={{ textAlign: "right", padding: "4px 10px", color: p.textDim, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>Users</th>
            {Array.from({ length: maxOffset + 1 }, (_, i) => (
              <th key={i} style={{ padding: 4, color: p.textDim, fontSize: 10, fontFamily: mono, minWidth: cellW }}>W{i}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map(([week, c]) => (
            <tr key={week}>
              <td style={{ padding: "4px 10px 4px 0", color: p.textMuted, whiteSpace: "nowrap" }}>
                {new Date(week).toLocaleDateString([], { month: "short", day: "numeric" })}
              </td>
              <td style={{ padding: "4px 10px", color: p.text, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>
                {c.size.toLocaleString()}
              </td>
              {Array.from({ length: maxOffset + 1 }, (_, i) => {
                const activeUsers = c.offsets.get(i);
                if (activeUsers == null) {
                  return <td key={i} style={{ minWidth: cellW }} />;
                }
                const pct = c.size > 0 ? activeUsers / c.size : 0;
                const alpha = 0.08 + pct * 0.82;
                return (
                  <td
                    key={i}
                    title={`${activeUsers.toLocaleString()} of ${c.size.toLocaleString()} users active`}
                    style={{
                      minWidth: cellW,
                      textAlign: "center",
                      padding: "6px 4px",
                      borderRadius: 4,
                      background: `rgba(57,135,229,${alpha.toFixed(2)})`,
                      color: pct > 0.5 ? "#0B0B0B" : p.text,
                      fontFamily: mono,
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: 600,
                    }}
                  >
                    {Math.round(pct * 100)}%
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TrendChart({ series, metric, granularity }) {
  const [ref, width] = useMeasure();
  const [hover, setHover] = useState(null);

  const PAD = { top: 12, right: 14, bottom: 26, left: 46 };
  const H = 250;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = H - PAD.top - PAD.bottom;

  const values = series.map((s) => s[metric]);
  const maxVal = Math.max(1, ...values);
  const step = niceStep(maxVal / 4);
  const yMax = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let t = 0; t <= yMax; t += step) ticks.push(t);

  const x = (i) => (series.length <= 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
  const y = (v) => plotH - (v / yMax) * plotH;

  const linePoints = series.map((s, i) => `${x(i)},${y(s[metric])}`).join(" ");
  const areaPath =
    series.length > 1
      ? `M ${x(0)},${y(series[0][metric])} L ${series
          .map((s, i) => `${x(i)},${y(s[metric])}`)
          .join(" L ")} L ${x(series.length - 1)},${plotH} L ${x(0)},${plotH} Z`
      : null;

  const labelEvery = Math.max(1, Math.ceil(series.length / 6));

  function onMove(e) {
    if (!series.length || !plotW) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - PAD.left;
    const idx = Math.round((px / plotW) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, idx)));
  }

  const hovered = hover != null ? series[hover] : null;
  const tooltipLeft = hover != null ? PAD.left + x(hover) : 0;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {width > 0 && (
        <svg
          width={width}
          height={H}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          style={{ display: "block", touchAction: "none" }}
        >
          <g transform={`translate(${PAD.left},${PAD.top})`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={plotW} y1={y(t)} y2={y(t)} stroke={chart.grid} strokeWidth={1} />
                <text
                  x={-8}
                  y={y(t)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill={p.textDim}
                  fontSize={10}
                  fontFamily={mono}
                >
                  {compact(t)}
                </text>
              </g>
            ))}
            <line x1={0} x2={plotW} y1={plotH} y2={plotH} stroke={chart.axis} strokeWidth={1} />
            {series.map((s, i) =>
              i % labelEvery === 0 ? (
                <text
                  key={i}
                  x={x(i)}
                  y={plotH + 16}
                  textAnchor="middle"
                  fill={p.textDim}
                  fontSize={10}
                  fontFamily={mono}
                >
                  {bucketLabel(s.bucket, granularity)}
                </text>
              ) : null
            )}
            {areaPath && <path d={areaPath} fill={chart.series} opacity={0.1} />}
            {series.length > 1 && (
              <polyline
                points={linePoints}
                fill="none"
                stroke={chart.series}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {hover != null && (
              <line x1={x(hover)} x2={x(hover)} y1={0} y2={plotH} stroke={p.borderLight} strokeWidth={1} />
            )}
            {hover != null && (
              <circle
                cx={x(hover)}
                cy={y(series[hover][metric])}
                r={4}
                fill={chart.series}
                stroke={p.surface}
                strokeWidth={2}
              />
            )}
          </g>
        </svg>
      )}
      {hovered && (
        <div
          style={{
            position: "absolute",
            top: 8,
            left: Math.min(Math.max(tooltipLeft - 70, 0), Math.max(width - 150, 0)),
            background: p.bg,
            border: `1px solid ${p.borderLight}`,
            borderRadius: 8,
            padding: "8px 12px",
            pointerEvents: "none",
            fontFamily: font,
            minWidth: 130,
            zIndex: 5,
          }}
        >
          <div style={{ fontSize: 11, color: p.textDim, marginBottom: 4 }}>
            {bucketLabel(hovered.bucket, granularity)}
          </div>
          {["events", "users"].map((m) => (
            <div key={m} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              <span style={{ width: 12, height: 2, background: m === metric ? chart.series : p.textDim, borderRadius: 1 }} />
              <span style={{ color: p.text, fontWeight: 700, fontFamily: mono }}>{hovered[m].toLocaleString()}</span>
              <span style={{ color: p.textMuted }}>{m === "events" ? "events" : "users"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TrendTable({ series, granularity }) {
  return (
    <div style={{ maxHeight: 250, overflowY: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: font, fontSize: 12 }}>
        <thead>
          <tr>
            {["Period", "Events", "Users"].map((h) => (
              <th key={h} style={{ textAlign: h === "Period" ? "left" : "right", padding: "6px 10px", color: p.textDim, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, borderBottom: `1px solid ${p.border}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map((s, i) => (
            <tr key={i}>
              <td style={{ padding: "6px 10px", color: p.textMuted, borderBottom: `1px solid ${p.border}` }}>{bucketLabel(s.bucket, granularity)}</td>
              <td style={{ padding: "6px 10px", color: p.text, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", borderBottom: `1px solid ${p.border}` }}>{s.events.toLocaleString()}</td>
              <td style={{ padding: "6px 10px", color: p.textMuted, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", borderBottom: `1px solid ${p.border}` }}>{s.users.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TopEvents({ topEvents }) {
  const max = Math.max(1, ...topEvents.map((e) => Number(e.events)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {topEvents.map((e) => (
        <div key={e.event_name} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 160px) 1fr 110px", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: p.text, fontFamily: font, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={e.event_name}>
            {e.event_name}
          </span>
          <div style={{ height: 14 }}>
            <div
              style={{
                width: `${Math.max(2, (Number(e.events) / max) * 100)}%`,
                height: "100%",
                background: chart.series,
                borderRadius: "0 4px 4px 0",
              }}
            />
          </div>
          <span style={{ fontSize: 11, fontFamily: mono, color: p.textMuted, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            <span style={{ color: p.text, fontWeight: 600 }}>{Number(e.events).toLocaleString()}</span>
            {" · "}
            {compact(e.users)} users
          </span>
        </div>
      ))}
      {topEvents.length === 0 && (
        <div style={{ padding: 30, textAlign: "center", fontSize: 12, color: p.textDim, fontFamily: font }}>No events in this period</div>
      )}
    </div>
  );
}

export function FunnelChart({ results, maxCount }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-end", minHeight: 170 }}>
      {results.map((r, i) => {
        const count = Number(r.user_count);
        const prevCount = i > 0 ? Number(results[i - 1].user_count) : null;
        const stepConv = prevCount != null ? (prevCount > 0 ? Math.round((count / prevCount) * 100) : 0) : null;
        const barH = Math.max(4, (count / maxCount) * 110);
        return (
          <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, justifyContent: "flex-end" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: p.text, fontFamily: font }}>{compact(count)}</span>
            <div
              title={`${r.step_name}: ${count.toLocaleString()} users`}
              style={{ width: "100%", maxWidth: 24, height: barH, background: chart.ordinalRamp[Math.min(i, chart.ordinalRamp.length - 1)], borderRadius: "4px 4px 0 0" }}
            />
            <span style={{ fontSize: 11, color: p.textMuted, fontFamily: font, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.step_name}>
              {r.step_name}
            </span>
            <span style={{ fontSize: 10, color: p.textDim, fontFamily: mono }}>
              {stepConv != null ? `${stepConv}% of prev` : "entry"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FunnelCard({ eventNames, presetId }) {
  const { steps: results, loading, run } = useFunnel();
  const [steps, setSteps] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("od_funnel_steps") || "[]");
      return Array.isArray(saved) && saved.length >= 2 ? saved : ["", ""];
    } catch {
      return ["", ""];
    }
  });

  const validSteps = steps.filter(Boolean);
  const canRun = validSteps.length >= 2 && validSteps.length === steps.length;

  const runFunnel = useCallback(() => {
    if (!canRun) return;
    localStorage.setItem("od_funnel_steps", JSON.stringify(steps));
    run(steps, presetId);
  }, [canRun, steps, presetId, run]);

  useEffect(() => {
    if (canRun) runFunnel();
    // Re-run automatically when the date range changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetId]);

  const counts = results.map((r) => Number(r.user_count));
  const maxCount = Math.max(1, ...counts);
  const overall = counts.length >= 2 && counts[0] > 0 ? Math.round((counts[counts.length - 1] / counts[0]) * 100) : null;

  const selectStyle = {
    flex: 1,
    minWidth: 0,
    padding: "7px 10px",
    borderRadius: 8,
    border: `1px solid ${p.borderLight}`,
    background: p.bg,
    color: p.text,
    fontSize: 12,
    fontFamily: font,
  };

  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <span style={cardTitleStyle}>Funnel</span>
        {overall != null && (
          <span style={{ fontSize: 12, fontFamily: font, color: p.textMuted }}>
            Overall conversion <strong style={{ color: p.text, fontFamily: mono }}>{overall}%</strong>
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
        {steps.map((step, i) => (
          <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ width: 18, fontSize: 11, color: p.textDim, fontFamily: mono, textAlign: "right" }}>{i + 1}</span>
            <select value={step} onChange={(e) => setSteps(steps.map((s, j) => (j === i ? e.target.value : s)))} style={selectStyle}>
              <option value="">Select event…</option>
              {eventNames.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            {steps.length > 2 && (
              <button
                onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                style={{ width: 26, height: 26, borderRadius: 6, border: `1px solid ${p.border}`, background: "transparent", color: p.textDim, cursor: "pointer", fontSize: 13 }}
              >
                ×
              </button>
            )}
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginLeft: 26 }}>
          {steps.length < 5 && (
            <button
              onClick={() => setSteps([...steps, ""])}
              style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${p.borderLight}`, background: "transparent", color: p.textMuted, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}
            >
              + Add step
            </button>
          )}
          <button
            onClick={runFunnel}
            disabled={!canRun || loading}
            style={{ padding: "6px 16px", borderRadius: 8, border: "none", background: canRun ? p.accent : p.border, color: canRun ? "#fff" : p.textDim, fontSize: 12, fontWeight: 600, cursor: canRun ? "pointer" : "not-allowed", fontFamily: font }}
          >
            {loading ? "Running…" : "Run funnel"}
          </button>
        </div>
      </div>

      {results.length > 0 && <FunnelChart results={results} maxCount={maxCount} />}
      {results.length === 0 && !loading && (
        <div style={{ padding: 24, textAlign: "center", fontSize: 12, color: p.textDim, fontFamily: font, border: `1px dashed ${p.border}`, borderRadius: 10 }}>
          Pick at least two events to measure conversion between them.
        </div>
      )}
    </div>
  );
}

function BreakdownCard({ eventNames, presetId }) {
  const [eventFilter, setEventFilter] = useState("");
  const [prop, setProp] = useState("");
  const { rows, keys, loading } = useBreakdown(presetId, eventFilter, prop);

  // Pick a sensible default property once keys arrive: a custom key like
  // "agent" or "feature" if the product sends one, otherwise page path.
  useEffect(() => {
    if (prop && keys.includes(prop)) return;
    const preferred = keys.find((k) => ["agent", "agent_id", "agent_name", "feature", "plan"].includes(k));
    setProp(preferred || (keys.includes("$path") ? "$path" : keys[0] || ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);

  const max = Math.max(1, ...rows.map((r) => Number(r.events)));
  const selectStyle = {
    padding: "7px 10px",
    borderRadius: 8,
    border: `1px solid ${p.borderLight}`,
    background: p.bg,
    color: p.text,
    fontSize: 12,
    fontFamily: font,
    maxWidth: 220,
  };

  return (
    <div style={{ ...cardStyle, marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <span style={cardTitleStyle}>Feature usage — breakdown</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} style={selectStyle}>
            <option value="">All events</option>
            {eventNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span style={{ fontSize: 11, color: p.textDim, fontFamily: font }}>by</span>
          <select value={prop} onChange={(e) => setProp(e.target.value)} style={selectStyle}>
            {!keys.length && <option value="">No properties yet</option>}
            {keys.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>
      </div>
      <div style={{ opacity: loading && rows.length ? 0.6 : 1, transition: "opacity 0.2s", display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map((r) => (
          <div key={r.value} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 220px) 1fr 110px", gap: 12, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: p.text, fontFamily: font, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.value}>
              {r.value}
            </span>
            <div style={{ height: 14 }}>
              <div style={{ width: `${Math.max(2, (Number(r.events) / max) * 100)}%`, height: "100%", background: chart.series, borderRadius: "0 4px 4px 0" }} />
            </div>
            <span style={{ fontSize: 11, fontFamily: mono, color: p.textMuted, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              <span style={{ color: p.text, fontWeight: 600 }}>{Number(r.events).toLocaleString()}</span>
              {" · "}
              {compact(r.users)} users
            </span>
          </div>
        ))}
        {rows.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", fontSize: 12, color: p.textDim, fontFamily: font }}>
            {prop ? "No data for this property in the selected period." : "Send events with properties (e.g. agent, feature) to break usage down here."}
          </div>
        )}
      </div>
    </div>
  );
}

export function BarList({ rows, valueLabel }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.events)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rows.map((r) => (
        <div key={r.value} style={{ display: "grid", gridTemplateColumns: "minmax(70px, 150px) 1fr 110px", gap: 10, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: p.text, fontFamily: font, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.value}>
            {r.value}
          </span>
          <div style={{ height: 12 }}>
            <div style={{ width: `${Math.max(2, (Number(r.events) / max) * 100)}%`, height: "100%", background: chart.series, borderRadius: "0 4px 4px 0" }} />
          </div>
          <span style={{ fontSize: 11, fontFamily: mono, color: p.textMuted, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            <span style={{ color: p.text, fontWeight: 600 }}>{Number(r.events).toLocaleString()}</span>
            {Number(r.tokens) > 0 && ` · ${compact(r.tokens)} tok`}
            {valueLabel && !Number(r.tokens) && ` ${valueLabel}`}
          </span>
        </div>
      ))}
    </div>
  );
}

const PROFILE_SECTIONS = [
  ["model", "Models used"],
  ["agent", "Agents used"],
  ["plugin", "Plugins used"],
  ["feature", "Features used"],
  ["$path", "Pages visited"],
];

function UserModal({ user, presetId, onClose }) {
  const detail = useUserDetail(user?.distinct_id, presetId);
  if (!user) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(4px)" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: p.surface, border: `1px solid ${p.border}`, borderRadius: 14, width: "100%", maxWidth: 640, maxHeight: "90vh", overflow: "auto", padding: "26px 30px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 4 }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: p.text, fontFamily: mono, overflowWrap: "anywhere" }}>{user.distinct_id}</h2>
            <div style={{ marginTop: 6, fontSize: 12, color: p.textMuted, fontFamily: font }}>
              First seen {new Date(user.first_seen).toLocaleDateString()} · Last seen {new Date(user.last_seen).toLocaleString()}
            </div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 6, border: `1px solid ${p.border}`, background: "transparent", color: p.textDim, fontSize: 14, cursor: "pointer", flexShrink: 0 }}>×</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, margin: "16px 0 20px" }}>
          {[
            ["Events", compact(user.events)],
            ["Sessions", compact(user.sessions)],
            ["Tokens spent", compact(user.tokens)],
          ].map(([label, value]) => (
            <div key={label} style={{ background: p.bg, border: `1px solid ${p.border}`, borderRadius: 10, padding: "10px 14px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: p.textDim, letterSpacing: 0.5, textTransform: "uppercase", fontFamily: font, marginBottom: 2 }}>{label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: p.text, fontFamily: font }}>{value}</div>
            </div>
          ))}
        </div>

        {!detail && <div style={{ padding: 30, textAlign: "center", color: p.textDim, fontSize: 12, fontFamily: font }}>Loading profile…</div>}

        {detail && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {detail.topEvents.length > 0 && (
              <div>
                <div style={{ ...cardTitleStyle, marginBottom: 10 }}>Top events</div>
                <BarList rows={detail.topEvents.map((e) => ({ value: e.event_name, events: e.events, tokens: 0 }))} />
              </div>
            )}
            {PROFILE_SECTIONS.filter(([prop]) => detail.breakdowns[prop]).map(([prop, label]) => (
              <div key={prop}>
                <div style={{ ...cardTitleStyle, marginBottom: 10 }}>{label}</div>
                <BarList rows={detail.breakdowns[prop]} />
              </div>
            ))}
            <div>
              <div style={{ ...cardTitleStyle, marginBottom: 10 }}>Recent activity</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 220, overflowY: "auto" }}>
                {detail.recent.map((e) => (
                  <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", borderRadius: 8, background: p.bg, border: `1px solid ${p.border}`, fontSize: 12 }}>
                    <span style={{ fontFamily: mono, fontSize: 11, color: p.textDim, whiteSpace: "nowrap" }}>
                      {new Date(e.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span style={{ color: p.text, fontWeight: 600, fontFamily: font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.event_name}</span>
                    {(e.properties?.agent || e.properties?.model || e.properties?.feature) && (
                      <span style={{ fontSize: 11, color: p.textDim, fontFamily: mono, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {[e.properties.agent, e.properties.model, e.properties.feature].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                ))}
                {detail.recent.length === 0 && <div style={{ padding: 16, textAlign: "center", color: p.textDim, fontSize: 12, fontFamily: font }}>No activity in this period.</div>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function UsersCard({ presetId }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const { users, loading } = useUsers(presetId, search);

  return (
    <div style={{ ...cardStyle, marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <span style={cardTitleStyle}>Users — per-user usage</span>
        <input
          type="text"
          placeholder="Search user id…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${p.borderLight}`, background: p.bg, color: p.text, fontSize: 12, fontFamily: font, outline: "none", width: 220 }}
        />
      </div>
      <div style={{ opacity: loading && users.length ? 0.6 : 1, transition: "opacity 0.2s", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: font, fontSize: 12 }}>
          <thead>
            <tr>
              {["User", "Events", "Sessions", "Tokens", "Last seen"].map((h, i) => (
                <th key={h} style={{ textAlign: i === 0 ? "left" : "right", padding: "8px 12px", color: p.textDim, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, borderBottom: `1px solid ${p.border}`, whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr
                key={u.distinct_id}
                onClick={() => setSelected(u)}
                style={{ cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = p.surfaceHover)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <td style={{ padding: "9px 12px", color: p.text, fontFamily: mono, fontSize: 11, borderBottom: `1px solid ${p.border}`, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.distinct_id}</td>
                <td style={{ padding: "9px 12px", color: p.text, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", fontWeight: 600, borderBottom: `1px solid ${p.border}` }}>{Number(u.events).toLocaleString()}</td>
                <td style={{ padding: "9px 12px", color: p.textMuted, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", borderBottom: `1px solid ${p.border}` }}>{Number(u.sessions).toLocaleString()}</td>
                <td style={{ padding: "9px 12px", color: p.textMuted, textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", borderBottom: `1px solid ${p.border}` }}>{Number(u.tokens) > 0 ? compact(u.tokens) : "—"}</td>
                <td style={{ padding: "9px 12px", color: p.textDim, textAlign: "right", fontFamily: mono, fontSize: 11, borderBottom: `1px solid ${p.border}`, whiteSpace: "nowrap" }}>{new Date(u.last_seen).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr><td colSpan={5} style={{ padding: 30, textAlign: "center", color: p.textDim }}>No users in this period{search ? " matching your search" : ""}.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {selected && <UserModal user={selected} presetId={presetId} onClose={() => setSelected(null)} />}
    </div>
  );
}

function LiveFeed() {
  const events = useLiveEvents(50);
  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={cardTitleStyle}>Live events</span>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#0CA30C" }} />
      </div>
      <div style={{ maxHeight: 320, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
        {events.map((e) => (
          <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 8, background: p.bg, border: `1px solid ${p.border}`, fontSize: 12 }}>
            <span style={{ fontFamily: mono, fontSize: 11, color: p.textDim, whiteSpace: "nowrap" }}>
              {new Date(e.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
            <span style={{ padding: "2px 8px", borderRadius: 6, background: p.accentSoft, color: p.accent, fontWeight: 600, fontFamily: font, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 200 }} title={e.event_name}>
              {e.event_name}
            </span>
            <span style={{ fontFamily: mono, fontSize: 11, color: p.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }} title={e.distinct_id}>
              {e.distinct_id}
            </span>
            {e.properties?.$path && (
              <span style={{ fontSize: 11, color: p.textDim, fontFamily: mono, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 160 }}>
                {e.properties.$path}
              </span>
            )}
          </div>
        ))}
        {events.length === 0 && (
          <div style={{ padding: 30, textAlign: "center", fontSize: 12, color: p.textDim, fontFamily: font }}>
            Waiting for events… they appear here in real time.
          </div>
        )}
      </div>
    </div>
  );
}

function SetupGuide() {
  const url = import.meta.env.VITE_SUPABASE_URL || "https://YOURPROJECT.supabase.co";
  const snippet = `<script src="${window.location.origin}/od-analytics.js"></script>
<script>
  od.init("${url}", "YOUR_SUPABASE_ANON_KEY", { app: "ondemand" });
  // after login:
  od.identify("user_123");
  // anywhere:
  od.track("Signup Completed", { plan: "pro" });
</script>`;
  return (
    <div style={{ ...cardStyle, marginBottom: 20 }}>
      <div style={{ ...cardTitleStyle, marginBottom: 8 }}>Get started — no events yet</div>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: p.textMuted, fontFamily: font, lineHeight: 1.5 }}>
        1. Run <code style={{ fontFamily: mono, color: p.accent }}>src/supabase/analytics-schema.sql</code> in your Supabase SQL editor. 2. Paste this snippet into OnDemand:
      </p>
      <pre style={{ margin: 0, padding: "14px 16px", background: p.bg, border: `1px solid ${p.border}`, borderRadius: 10, fontSize: 12, fontFamily: mono, color: p.text, overflowX: "auto", lineHeight: 1.6 }}>
        {snippet}
      </pre>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [preset, setPreset] = useState("30d");
  const [metric, setMetric] = useState("events");
  const [showTable, setShowTable] = useState(false);
  const { totals, tokens, series, topEvents, loading, error, refetch } = useAnalytics(preset);
  const eventNames = useEventNames();
  const { active, retention } = useGrowth();

  useEffect(() => {
    const t = setInterval(refetch, 60000);
    return () => clearInterval(t);
  }, [refetch]);

  const granularity = preset === "today" ? "hour" : "day";
  const hasData = totals != null;
  const isEmpty = hasData && Number(totals.events) === 0;
  const eventsPerUser = hasData && Number(totals.users) > 0 ? (Number(totals.events) / Number(totals.users)).toFixed(1) : "—";

  const toggleBtn = (active) => ({
    padding: "6px 14px",
    border: "none",
    background: active ? p.accentSoft : "transparent",
    color: active ? p.accent : p.textMuted,
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: font,
  });

  return (
    <div>
      {isEmpty && <SetupGuide />}

      <div style={{ marginBottom: 24 }}>
        <div style={{ ...cardTitleStyle, marginBottom: 10 }}>Growth — as of today</div>
        <GrowthTiles active={active} />
      </div>

      <div style={{ ...cardStyle, marginBottom: 24 }}>
        <div style={{ ...cardTitleStyle, marginBottom: 14 }}>Weekly retention — % of each cohort active in later weeks</div>
        <RetentionGrid rows={retention} />
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", borderRadius: 8, border: `1px solid ${p.borderLight}`, overflow: "hidden" }}>
          {RANGE_PRESETS.map((r) => (
            <button key={r.id} onClick={() => setPreset(r.id)} style={toggleBtn(preset === r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <button
          onClick={refetch}
          style={{ padding: "6px 14px", borderRadius: 8, border: `1px solid ${p.borderLight}`, background: "transparent", color: p.textMuted, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}
        >
          ↻ Refresh
        </button>
        {error && <span style={{ fontSize: 12, color: p.danger, fontFamily: font }}>Failed to load — has analytics-schema.sql been run?</span>}
      </div>

      <div style={{ opacity: loading && hasData ? 0.6 : 1, transition: "opacity 0.2s" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 20 }}>
          <StatTile label="Events" value={hasData ? compact(totals.events) : "—"} />
          <StatTile label="Unique users" value={hasData ? compact(totals.users) : "—"} />
          <StatTile label="Sessions" value={hasData ? compact(totals.sessions) : "—"} />
          <StatTile label="Events per user" value={eventsPerUser} />
          {tokens > 0 && <StatTile label="Tokens spent" value={compact(tokens)} />}
        </div>

        <div style={{ ...cardStyle, marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
            <span style={cardTitleStyle}>{metric === "events" ? "Events over time" : "Unique users over time"}</span>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ display: "flex", borderRadius: 8, border: `1px solid ${p.borderLight}`, overflow: "hidden" }}>
                <button onClick={() => setMetric("events")} style={toggleBtn(metric === "events")}>Events</button>
                <button onClick={() => setMetric("users")} style={toggleBtn(metric === "users")}>Users</button>
              </div>
              <div style={{ display: "flex", borderRadius: 8, border: `1px solid ${p.borderLight}`, overflow: "hidden" }}>
                <button onClick={() => setShowTable(false)} style={toggleBtn(!showTable)}>Chart</button>
                <button onClick={() => setShowTable(true)} style={toggleBtn(showTable)}>Table</button>
              </div>
            </div>
          </div>
          {showTable ? (
            <TrendTable series={series} granularity={granularity} />
          ) : (
            <TrendChart series={series} metric={metric} granularity={granularity} />
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 20, marginBottom: 20 }}>
          <div style={cardStyle}>
            <div style={{ ...cardTitleStyle, marginBottom: 14 }}>Top events</div>
            <TopEvents topEvents={topEvents} />
          </div>
          <FunnelCard eventNames={eventNames} presetId={preset} />
        </div>

        <BreakdownCard eventNames={eventNames} presetId={preset} />

        <UsersCard presetId={preset} />

        <LiveFeed />
      </div>
    </div>
  );
}
