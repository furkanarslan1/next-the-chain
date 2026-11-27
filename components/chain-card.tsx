"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import {
  LuArchive,
  LuCheck,
  LuEllipsis,
  LuRotateCcw,
  LuTrash2,
  LuUsers,
} from "react-icons/lu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChainVisual } from "@/components/chain-visual";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { JokerInfo } from "@/components/joker-info";
import { ShareDialog } from "@/components/share-dialog";
import {
  archiveChain,
  checkIn,
  deleteChain,
  reportRelapse,
  restoreChain,
} from "@/app/chains/actions";
import type { Chain } from "@/lib/chains";
import { toast } from "@/lib/toast-store";

type Props = {
  chain: Chain;
  doneToday: boolean;
  jokersUsed: number;
  jokerUsedYesterday: boolean;
  // Bu hafta tamamlanan gün sayısı (haftalık hedefli zincirler için).
  weekDone: number;
  // Bu haftanın gerçek hedefi: ilk (kısmi) haftada kalan günle sınırlı. Günlük zincirde null.
  weekGoal: number | null;
};

export function ChainCard({
  chain,
  doneToday,
  jokersUsed,
  jokerUsedYesterday,
  weekDone,
  weekGoal,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<"relapse" | "delete" | null>(null);
  // İyimser tamamlama: sunucu cevabını beklemeden halka eklenir; hata olursa React geri alır.
  const [optimistic, addLink] = useOptimistic(
    { done: doneToday, length: chain.current_length, best: chain.best_length, total: chain.total_completed, week: weekDone },
    (state) =>
      state.done
        ? state
        : {
            done: true,
            length: state.length + 1,
            best: Math.max(state.best, state.length + 1),
            total: state.total + 1,
            week: state.week + 1,
          },
  );

  const isQuit = chain.kind === "quit";
  const color = chain.color;
  const jokersLeft = Math.max(chain.weekly_jokers - jokersUsed, 0);
  const goal = chain.goal_per_week;

  function complete() {
    if (optimistic.done) return;
    setError(undefined);
    // Dokunuşa anında karşılık: kısa titreşim (destekleyen telefonlarda) ve kutlama.
    navigator.vibrate?.(25);
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 1400);
    startTransition(async () => {
      addLink(null);
      const result = await checkIn(chain.id);
      if (!result.ok) {
        setCelebrate(false);
        setError(result.error);
      }
    });
  }

  function relapse() {
    startTransition(async () => {
      const result = await reportRelapse(chain.id);
      if (!result.ok) setError(result.error);
    });
  }

  function archive() {
    startTransition(async () => {
      const result = await archiveChain(chain.id);
      if (!result.ok) return setError(result.error);
      // Kart ekrandan gider; geri alma bildirimi uygulama genelinde kalır.
      toast(`"${chain.title}" arşivlendi.`, {
        action: {
          label: "Geri al",
          onClick: async () => {
            const undo = await restoreChain(chain.id);
            if (!undo.ok) toast(undo.error, { tone: "error" });
          },
        },
      });
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteChain(chain.id);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <article
      data-tour="chain-card"
      className="relative overflow-hidden rounded-3xl border p-4 shadow-lg shadow-black/20"
      style={{
        borderColor: `${color}3d`,
        backgroundColor: "color-mix(in oklab, var(--card) 88%, transparent)",
        backgroundImage: `radial-gradient(110% 70% at 50% 30%, ${color}26 0%, transparent 65%), linear-gradient(180deg, ${color}12, transparent 38%)`,
      }}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
            />
            <h2 className="truncate text-base font-semibold">{chain.title}</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            {isQuit ? "Bırakıyorum" : goal ? `Haftada ${goal} gün` : "Her gün"}
            {chain.group_id ? " · Ortak zincir" : ""}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`${chain.title} zincir seçenekleri`}
            data-tour="menu"
            disabled={pending}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted-foreground outline-none transition-colors hover:bg-white/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LuEllipsis className="size-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {isQuit && (
              <DropdownMenuItem onClick={() => setConfirm("relapse")}>
                <LuRotateCcw aria-hidden />
                Nüks oldu
              </DropdownMenuItem>
            )}
            {!chain.group_id && (
              <DropdownMenuItem onClick={archive}>
                <LuArchive aria-hidden />
                Arşivle
              </DropdownMenuItem>
            )}
            {(isQuit || !chain.group_id) && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onClick={() => setConfirm("delete")}>
              <LuTrash2 aria-hidden />
              Zinciri sil
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <ConfirmDialog
        open={confirm === "relapse"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Nüks mü oldu?"
        description="Zincirin sıfırlanacak. En uzun serin ve toplam halka sayın korunur. Yarın yeniden başlayabilirsin."
        confirmLabel="Sıfırla"
        destructive
        onConfirm={relapse}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Zinciri sil"
        description={
          chain.group_id
            ? `"${chain.title}" ortak bir zincir. Silersen gruptan düşersin (grubun sahibiysen grup dağılır). Bu işlem geri alınamaz.`
            : `"${chain.title}" geçmişiyle birlikte kalıcı olarak silinecek. Durdurmak istiyorsan arşivlemeyi düşün.`
        }
        confirmLabel="Sil"
        destructive
        onConfirm={remove}
      />

      <div
        className={`relative mx-auto my-3 w-full ${
          optimistic.length > 20 ? "aspect-square max-w-64" : "aspect-[3/2] max-w-72"
        }`}
      >
        <ChainVisual
          length={optimistic.length}
          color={color}
          pending={!optimistic.done}
          justAdded={celebrate}
          className="size-full"
        />
        {celebrate && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="plus-one text-3xl font-bold" style={{ color }}>
              +1 zincir
            </span>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-black/25 py-2.5 text-center">
        <Stat label="Seri" value={optimistic.length} color={color} />
        <Stat label="En uzun" value={optimistic.best} />
        <Stat label="Toplam" value={optimistic.total} />
      </dl>

      {goal ? (
        <div className="mt-3 text-xs text-muted-foreground">
          <WeekGoalStatus color={color} goal={weekGoal ?? goal} partial={(weekGoal ?? goal) < goal} done={optimistic.week} />
        </div>
      ) : (
        <div data-tour="joker" className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <JokerStatus color={color} weekly={chain.weekly_jokers} left={jokersLeft} />
          <JokerInfo
            chainId={chain.id}
            weekly={chain.weekly_jokers}
            left={jokersLeft}
            pending={
              chain.pending_weekly_jokers !== null && chain.pending_jokers_from
                ? { value: chain.pending_weekly_jokers, from: chain.pending_jokers_from }
                : null
            }
            locked={chain.group_id ? "group" : null}
          />
        </div>
      )}

      {jokerUsedYesterday && (
        <p className="mt-2 text-xs text-amber-400">
          Dün joker kullanıldı, zincirin korundu.
        </p>
      )}

      {chain.group_id && (
        <Link
          href={`/groups/${chain.group_id}`}
          className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <LuUsers className="size-3.5" aria-hidden />
          Grubu gör
        </Link>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
        {optimistic.done ? (
          <div
            className="flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-medium"
            style={{ borderColor: `${color}66`, color, backgroundColor: `${color}14` }}
          >
            <LuCheck className="size-5" aria-hidden />
            Bugün tamam
          </div>
        ) : (
          <Button
            data-tour="checkin"
            size="lg"
            className="h-12 rounded-xl text-base font-semibold text-black shadow-lg"
            style={{ backgroundColor: color, boxShadow: `0 6px 20px ${color}55` }}
            onClick={complete}
            disabled={pending}
          >
            {isQuit ? "Bugün temiz kaldım" : "Bugünü tamamla"}
          </Button>
        )}
        <ShareDialog
          target={{ type: "chain", id: chain.id }}
          label={`${chain.title} kartını paylaş`}
          trigger="large"
          fileName="the-chain"
        />
      </div>
    </article>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="space-y-0.5">
      <dd className="text-xl font-semibold tabular-nums" style={color ? { color } : undefined}>
        {value}
      </dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  );
}

function JokerStatus({
  color,
  weekly,
  left,
}: {
  color: string;
  weekly: number;
  left: number;
}) {
  if (weekly === 0) {
    return (
      <span className="flex items-center gap-2">
        <span>Joker</span>
        <span className="tabular-nums">yok, günü kaçırma</span>
      </span>
    );
  }

  return (
    <span
      className="flex items-center gap-2"
      role="img"
      aria-label={`Bu hafta ${weekly} jokerden ${left} tanesi kaldı`}
    >
      <span>Joker</span>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: weekly }, (_, i) => (
          <span
            key={i}
            className="size-2 rounded-full border"
            style={i < left ? { backgroundColor: color, borderColor: color } : undefined}
          />
        ))}
      </span>
      <span className="tabular-nums">
        {left}/{weekly} kaldı
      </span>
    </span>
  );
}

// Haftalık hedefli zincir: bu hafta tamamlanan gün / hedef.
function WeekGoalStatus({
  color,
  goal,
  partial,
  done,
}: {
  color: string;
  goal: number;
  // İlk (kısmi) hafta: hedef, kalan gün sayısına indirildi.
  partial: boolean;
  done: number;
}) {
  const reached = done >= goal;
  return (
    <span
      className="flex items-center gap-2"
      role="img"
      aria-label={`Bu hafta hedefin ${goal} günden ${done} günü tamamlandı`}
    >
      <span>Bu hafta</span>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: goal }, (_, i) => (
          <span
            key={i}
            className="size-2 rounded-full border"
            style={i < done ? { backgroundColor: color, borderColor: color } : undefined}
          />
        ))}
      </span>
      <span className="tabular-nums">
        {Math.min(done, goal)}/{goal} gün{reached ? ", hedef tamam" : partial ? " (ilk hafta)" : ""}
      </span>
    </span>
  );
}
