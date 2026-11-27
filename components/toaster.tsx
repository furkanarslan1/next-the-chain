"use client";

import { useSyncExternalStore } from "react";
import { LuX } from "react-icons/lu";
import { dismissToast, getServerToasts, getToasts, subscribeToasts } from "@/lib/toast-store";

// Kök düzende: alt menünün hemen üstünde kısa bildirimler.
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto flex max-w-md flex-col gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg shadow-black/30 backdrop-blur animate-in fade-in-0 slide-in-from-bottom-2 ${
            t.tone === "error"
              ? "border-red-500/30 bg-red-950/80 text-red-100"
              : "border-white/10 bg-popover/95 text-popover-foreground"
          }`}
        >
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                dismissToast(t.id);
                t.action?.onClick();
              }}
              className="shrink-0 rounded-lg px-2 py-1 font-semibold text-amber-300 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="Kapat"
            onClick={() => dismissToast(t.id)}
            className="-mr-1 shrink-0 rounded-full p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LuX className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
