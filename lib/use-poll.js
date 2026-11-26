"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Fetch JSON now and every `interval` ms. Keeps last good data on failure and exposes `error`. */
export function usePoll(url, interval = 5000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const alive = useRef(true);
  const load = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      if (alive.current) { setData(d); setError(null); }
    } catch (e) {
      if (alive.current) setError(e.message);
    }
  }, [url]);
  useEffect(() => {
    alive.current = true;
    load();
    const t = interval ? setInterval(load, interval) : null;
    return () => { alive.current = false; if (t) clearInterval(t); };
  }, [load, interval]);
  return { data, error, reload: load };
}
