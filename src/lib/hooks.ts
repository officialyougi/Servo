"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AssetSymbol } from "./assets";
import type { Timeframe, TouchEvent } from "./markets";

interface Loadable<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
}

function usePolling<T>(url: string | null, intervalMs: number): Loadable<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const urlRef = useRef(url);
  urlRef.current = url;

  const load = useCallback(async () => {
    const u = urlRef.current;
    if (!u) return;
    setLoading(true);
    try {
      const res = await fetch(u);
      const j = await res.json();
      if (urlRef.current !== u) return;
      if (!res.ok) throw new Error(j?.error ?? `HTTP ${res.status}`);
      setData(j as T);
      setError(null);
    } catch (e) {
      if (urlRef.current === u) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (urlRef.current === u) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError(null);
    if (!url) return;
    load();
    const id = setInterval(load, intervalMs);
    return () => clearInterval(id);
  }, [url, intervalMs, load]);

  return { data, error, loading, refresh: load };
}

export interface MarketsPayload {
  asset: AssetSymbol;
  fetchedAt: number;
  events: Partial<Record<Timeframe, TouchEvent>>;
}

export function useMarkets(asset: AssetSymbol | null) {
  return usePolling<MarketsPayload>(asset ? `/api/markets?asset=${asset}` : null, 30_000);
}

export interface PricePayload {
  asset: AssetSymbol;
  price: number;
  low24h: number;
  high24h: number;
  change24h: number;
  source: string;
}

export function usePrice(asset: AssetSymbol | null) {
  return usePolling<PricePayload>(asset ? `/api/price?asset=${asset}` : null, 8_000);
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }, [key, value, ready]);
  return [value, setValue, ready] as const;
}
