import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../supabaseClient";

export const RANGE_PRESETS = [
  { id: "today", label: "Today", days: 1, granularity: "hour" },
  { id: "7d", label: "Last 7 days", days: 7, granularity: "day" },
  { id: "30d", label: "Last 30 days", days: 30, granularity: "day" },
  { id: "90d", label: "Last 90 days", days: 90, granularity: "day" },
];

export function rangeToWindow(presetId) {
  const preset = RANGE_PRESETS.find((r) => r.id === presetId) || RANGE_PRESETS[2];
  const to = new Date();
  const from = new Date();
  if (preset.id === "today") {
    from.setHours(0, 0, 0, 0);
  } else {
    from.setDate(from.getDate() - preset.days);
  }
  return { from, to, granularity: preset.granularity };
}

function fillBuckets(rows, from, to, granularity) {
  const stepMs = granularity === "hour" ? 3600000 : 86400000;
  const byBucket = new Map();
  for (const r of rows) {
    byBucket.set(new Date(r.bucket).getTime(), r);
  }
  const start = new Date(from);
  if (granularity === "hour") start.setMinutes(0, 0, 0);
  else start.setHours(0, 0, 0, 0);

  const filled = [];
  for (let t = start.getTime(); t <= to.getTime(); t += stepMs) {
    const row = byBucket.get(t);
    filled.push({
      bucket: new Date(t),
      events: row ? Number(row.events) : 0,
      users: row ? Number(row.users) : 0,
    });
  }
  return filled;
}

export function useAnalytics(presetId) {
  const [data, setData] = useState({ totals: null, tokens: 0, series: [], topEvents: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { from, to, granularity } = rangeToWindow(presetId);
    const args = { from_ts: from.toISOString(), to_ts: to.toISOString() };
    const seriesFn = granularity === "hour" ? "analytics_hourly_stats" : "analytics_daily_stats";

    const [totalsRes, seriesRes, topRes, tokensRes] = await Promise.all([
      supabase.rpc("analytics_totals", args),
      supabase.rpc(seriesFn, args),
      supabase.rpc("analytics_top_events", { ...args, lim: 10 }),
      supabase.rpc("analytics_property_sum", { ...args, prop: "tokens" }),
    ]);

    const firstError = totalsRes.error || seriesRes.error || topRes.error;
    if (firstError) {
      console.error("Analytics fetch error:", firstError.message);
      setError(firstError.message);
    } else {
      setError(null);
      setData({
        totals: totalsRes.data?.[0] || { events: 0, users: 0, sessions: 0 },
        tokens: tokensRes.error ? 0 : Number(tokensRes.data) || 0,
        series: fillBuckets(seriesRes.data || [], from, to, granularity),
        topEvents: topRes.data || [],
      });
    }
    setLoading(false);
  }, [presetId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return { ...data, loading, error, refetch: fetchAll };
}

export function useEventNames() {
  const [names, setNames] = useState([]);

  useEffect(() => {
    const from = new Date();
    from.setDate(from.getDate() - 90);
    supabase
      .rpc("analytics_event_names", { from_ts: from.toISOString() })
      .then(({ data, error }) => {
        if (!error && data) setNames(data.map((r) => r.event_name));
      });
  }, []);

  return names;
}

export function useGrowth() {
  const [active, setActive] = useState(null);
  const [retention, setRetention] = useState([]);

  const fetchGrowth = useCallback(async () => {
    const [activeRes, retentionRes] = await Promise.all([
      supabase.rpc("analytics_active_users"),
      supabase.rpc("analytics_weekly_retention", { weeks_back: 8 }),
    ]);
    if (!activeRes.error && activeRes.data?.[0]) setActive(activeRes.data[0]);
    if (!retentionRes.error && retentionRes.data) setRetention(retentionRes.data);
    if (activeRes.error) console.error("Growth error:", activeRes.error.message);
  }, []);

  useEffect(() => {
    fetchGrowth();
    const t = setInterval(fetchGrowth, 120000);
    return () => clearInterval(t);
  }, [fetchGrowth]);

  return { active, retention };
}

export function useBreakdown(presetId, eventFilter, prop) {
  const [rows, setRows] = useState([]);
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const from = new Date();
    from.setDate(from.getDate() - 90);
    supabase
      .rpc("analytics_property_keys", {
        from_ts: from.toISOString(),
        event_filter: eventFilter || null,
      })
      .then(({ data, error }) => {
        if (!error && data) setKeys(data.map((r) => r.key));
      });
  }, [eventFilter]);

  useEffect(() => {
    if (!prop) {
      setRows([]);
      return;
    }
    setLoading(true);
    const { from, to } = rangeToWindow(presetId);
    supabase
      .rpc("analytics_property_breakdown", {
        prop,
        from_ts: from.toISOString(),
        to_ts: to.toISOString(),
        event_filter: eventFilter || null,
        lim: 12,
      })
      .then(({ data, error }) => {
        if (error) console.error("Breakdown error:", error.message);
        setRows(error ? [] : data || []);
        setLoading(false);
      });
  }, [presetId, eventFilter, prop]);

  return { rows, keys, loading };
}

export function useFunnel() {
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async (stepNames, presetId) => {
    if (!stepNames || stepNames.length < 2) return;
    setLoading(true);
    const { from, to } = rangeToWindow(presetId);
    const { data, error } = await supabase.rpc("analytics_funnel", {
      step_names: stepNames,
      from_ts: from.toISOString(),
      to_ts: to.toISOString(),
    });
    if (error) console.error("Funnel error:", error.message);
    setSteps(error ? [] : data || []);
    setLoading(false);
  }, []);

  return { steps, loading, run };
}

export function useUsers(presetId, search) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const { from, to } = rangeToWindow(presetId);
    const t = setTimeout(() => {
      supabase
        .rpc("analytics_users_list", {
          from_ts: from.toISOString(),
          to_ts: to.toISOString(),
          search: search?.trim() || null,
          lim: 50,
        })
        .then(({ data, error }) => {
          if (error) console.error("Users list error:", error.message);
          setUsers(error ? [] : data || []);
          setLoading(false);
        });
    }, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [presetId, search]);

  return { users, loading };
}

const PROFILE_PROPS = ["model", "agent", "plugin", "feature", "$path"];

export function useUserDetail(uid, presetId) {
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (!uid) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    const { from, to } = rangeToWindow(presetId);
    const args = { uid, from_ts: from.toISOString(), to_ts: to.toISOString() };

    Promise.all([
      supabase.rpc("analytics_user_top_events", args),
      ...PROFILE_PROPS.map((prop) => supabase.rpc("analytics_user_breakdown", { ...args, prop })),
      supabase
        .from("analytics_events")
        .select("id, event_name, properties, created_at")
        .eq("distinct_id", uid)
        .order("created_at", { ascending: false })
        .limit(30),
    ]).then(([topRes, ...rest]) => {
      if (cancelled) return;
      const recentRes = rest.pop();
      const breakdowns = {};
      PROFILE_PROPS.forEach((prop, i) => {
        const rows = rest[i].error ? [] : rest[i].data || [];
        if (rows.length) breakdowns[prop] = rows;
      });
      setDetail({
        topEvents: topRes.error ? [] : topRes.data || [],
        breakdowns,
        recent: recentRes.error ? [] : recentRes.data || [],
      });
    });

    return () => {
      cancelled = true;
    };
  }, [uid, presetId]);

  return detail;
}

export function useLiveEvents(limit = 50) {
  const [events, setEvents] = useState([]);
  const seenIds = useRef(new Set());

  useEffect(() => {
    supabase
      .from("analytics_events")
      .select("id, event_name, distinct_id, properties, created_at")
      .order("created_at", { ascending: false })
      .limit(limit)
      .then(({ data, error }) => {
        if (!error && data) {
          data.forEach((e) => seenIds.current.add(e.id));
          setEvents(data);
        }
      });

    const channel = supabase
      .channel("analytics-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "analytics_events" },
        (payload) => {
          if (seenIds.current.has(payload.new.id)) return;
          seenIds.current.add(payload.new.id);
          setEvents((prev) => [payload.new, ...prev].slice(0, limit));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [limit]);

  return events;
}
