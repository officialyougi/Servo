"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Wordmark } from "./Logo";
import { cx } from "./ui";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false, loading: () => <div className="h-10 w-36 rounded-xl bg-panel-2" /> },
);

export type Tab = "protect" | "shields";

export default function Header({ tab, onTab }: { tab?: Tab; onTab?: (t: Tab) => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="shrink-0">
          <Wordmark />
        </Link>
        {onTab && (
          <nav className="ml-2 hidden items-center gap-1 sm:flex">
            {(["protect", "shields"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => onTab(t)}
                className={cx(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === t ? "bg-panel-2 text-ink" : "text-muted hover:text-ink",
                )}
              >
                {t === "protect" ? "Protect" : "My shields"}
              </button>
            ))}
          </nav>
        )}
        <div className="ml-auto">
          <WalletMultiButton />
        </div>
      </div>
      {onTab && (
        <div className="flex border-t border-line/60 sm:hidden">
          {(["protect", "shields"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => onTab(t)}
              className={cx(
                "flex-1 py-2.5 text-sm font-medium",
                tab === t ? "text-ink shadow-[inset_0_-2px_0_var(--color-brand)]" : "text-muted",
              )}
            >
              {t === "protect" ? "Protect" : "My shields"}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
