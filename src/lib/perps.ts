"use client";

import { useEffect, useState } from "react";
import type { PerpPosition } from "./shield";

/** Reads open Jupiter Perps positions for a wallet via our server route (on-chain decode). */
export function useJupiterPerps(owner: string | null) {
  const [positions, setPositions] = useState<PerpPosition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPositions([]);
    setError(null);
    if (!owner) return;
    let alive = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/perps?owner=${owner}`);
        const j = await res.json();
        if (!res.ok) throw new Error(j?.error ?? `HTTP ${res.status}`);
        if (alive) setPositions((j.positions ?? []) as PerpPosition[]);
        if (alive) setError(null);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [owner]);

  return { positions, loading, error };
}
