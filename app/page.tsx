import { Suspense } from "react";
import Link from "next/link";
import { LuLink2, LuPlus } from "react-icons/lu";
import { Button } from "@/components/ui/button";
import { BottomNav } from "@/components/bottom-nav";
import { ChainCard } from "@/components/chain-card";
import { BadgesTile } from "@/components/badges-tile";
import { FriendsPanel } from "@/components/friends-panel";
import { GroupsToday } from "@/components/groups-today";
import { LeagueCard } from "@/components/league-card";
import { NewBadgeDialog } from "@/components/new-badge-dialog";
import { BADGES } from "@/lib/badges";
import { InstallHost } from "@/components/pwa/install-host";
import { HomeSkeleton } from "@/components/skeletons";
import { SkyTint } from "@/components/sky-tint";
import { RankAvatar } from "@/components/profile/rank-avatar";
import { RankUpDialog } from "@/components/profile/rank-up-dialog";
import { rankFor } from "@/lib/ranks";
import { TourHost } from "@/components/tour/tour-host";
import { TimezoneSync } from "@/components/timezone-sync";
import { TodaySummary } from "@/components/today-summary";
import { WeekStrip, type DayState } from "@/components/week-strip";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { closesIn } from "@/lib/leagues";
import {
  greetingFor,
  localDateOf,
  planLimit,
  todayIn,
  weekDates,
  weekDoneCount,
  weekGoalFor,
  weekStartOf,
  yesterdayOf,
  type Chain,
} from "@/lib/chains";

export default function Home() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-8 pb-28">
        <Suspense fallback={<HomeSkeleton />}>
          <Dashboard />
        </Suspense>
      </main>
      <BottomNav active="home" />
    </>
  );
}

async function Dashboard() {
  const supabase = await createClient();

  // Tüm aktif zincirleri tek çağrıda hesaplar: kaçırılan günleri joker hakkıyla kapatır ya da
  // zinciri sıfırlar. Profil sorgusunu beklemeden başlar (Supabase sorguları tembeldir;
  // Promise.resolve isteği hemen gönderir). Giriş yoksa auth.uid() boş olur, hiçbir şey yazmaz.
  const settled = Promise.resolve(supabase.rpc("settle_my_chains"));
  const { profile } = await requireProfile();

  const today = todayIn(profile.timezone);
  const yesterday = yesterdayOf(today);
  const limit = planLimit(profile.plan);

  const weekStart = weekStartOf(today);
  const [
    { data },
    { data: weekCheckIns },
    { data: standings },
    { data: badges },
    { data: ranking },
    { data: friendsToday },
    { data: groupsToday },
  ] = await Promise.all([
    settled,
    // Joker satırlarını settle yazar; bu haftanın kayıtları onu beklemeli. Diğerleri beklemez.
    settled.then(() =>
      supabase
        .from("check_ins")
        .select("chain_id, day, is_joker")
        .eq("user_id", profile.id)
        .gte("day", weekStart),
    ),
    supabase.rpc("league_standings"),
    supabase.rpc("my_badges"),
    supabase.rpc("friends_leaderboard", { p_from: weekStart }),
    supabase.rpc("friends_today"),
    supabase.rpc("my_groups_today"),
  ]);
  const chains: Chain[] = data ?? [];
  const checkIns = weekCheckIns ?? [];
  const myLeague = (standings ?? []).find((row) => row.lg_is_me);
  const newBadgeKeys = (badges ?? []).filter((b) => b.bd_is_new).map((b) => b.bd_badge);

  const jokersUsed = new Map<string, number>();
  const jokerYesterday = new Set<string>();
  for (const j of checkIns.filter((c) => c.is_joker)) {
    jokersUsed.set(j.chain_id, (jokersUsed.get(j.chain_id) ?? 0) + 1);
    if (j.day === yesterday) jokerYesterday.add(j.chain_id);
  }

  // Haftalık şerit: o gün var olan zincirlerin hepsi tamamsa dolu, bir kısmı tamamsa yarım.
  // Sadece aktif zincirler sayılır (arşivlenen/silinen zincirin halkası "tamam"ı şişirmesin);
  // zincirin açıldığı gün UTC'ye göre değil kullanıcının yerel tarihine göre alınır.
  const activeIds = new Set(chains.map((c) => c.id));
  const createdOn = new Map(chains.map((c) => [c.id, localDateOf(c.created_at, profile.timezone)]));
  const weekDays = weekDates(weekStart).map((day) => {
    let state: DayState;
    if (day > today) {
      state = "future";
    } else {
      const doneChains = new Set(
        checkIns
          .filter((c) => c.day === day && !c.is_joker && activeIds.has(c.chain_id))
          .map((c) => c.chain_id),
      );
      // Haftalık hedefli zincir, o gün yapıldıysa sayılır; yapılmayan gün eksik sayılmaz.
      const eligible = chains.filter(
        (c) =>
          (createdOn.get(c.id) ?? today) <= day &&
          (c.goal_per_week === null || doneChains.has(c.id)),
      ).length;
      const done = doneChains.size;
      state = eligible > 0 && done >= eligible ? "full" : done > 0 ? "partial" : "none";
    }
    return { state, today: day === today };
  });

  const doneFlags = chains.map(
    (chain) =>
      chain.last_day !== null && chain.last_day >= today && chain.current_length > 0,
  );
  const weekDone = chains.map((chain) => weekDoneCount(checkIns, chain.id));
  // İlk (kısmi) haftada hedef kalan gün sayısını aşamaz; veritabanıyla aynı hesap.
  const weekGoals = chains.map((chain) => weekGoalFor(chain, today));
  // Haftalık hedefi tamamlanmış zincir, bugün yapılmasa da özette tamam sayılır.
  const doneCount = chains.filter((_, i) => {
    const goal = weekGoals[i];
    return doneFlags[i] || (goal !== null && weekDone[i] >= goal);
  }).length;
  const rank = rankFor(profile.active_days);
  // Yeni rütbe kutlaması; yeni rozet penceresiyle çakışmasın diye o açıkken ertelenir.
  const rankUp = rank.current.index > profile.rank_seen && newBadgeKeys.length === 0;
  const atLimit = chains.length >= limit;

  return (
    <>
      <TimezoneSync current={profile.timezone} />
      <SkyTint colors={chains.map((c) => c.color)} />

      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm text-muted-foreground">{greetingFor(profile.timezone)}</p>
          <h1 className="truncate text-2xl font-semibold tracking-tight">@{profile.username}</h1>
          <p className="text-xs" style={{ color: rank.current.color }}>
            {rank.current.name}
          </p>
        </div>
        <Link
          href="/profile"
          aria-label={`Profilim, rütbe: ${rank.current.name}`}
          className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RankAvatar rank={rank.current.index} size={56} />
        </Link>
      </header>

      <TodaySummary done={doneCount} total={chains.length} />
      {chains.length > 0 && <WeekStrip days={weekDays} />}
      <InstallHost
        eligible={profile.tour_stage === 2 && profile.total_completed >= 1}
        alreadyRecorded={profile.pwa_installed_at !== null}
      />

      <div className="grid grid-cols-2 gap-3">
        {myLeague && (
          <LeagueCard
            tier={myLeague.lg_tier}
            place={myLeague.lg_place}
            size={myLeague.lg_size}
            score={myLeague.lg_score}
            remaining={closesIn(myLeague.lg_week_start)}
          />
        )}
        <BadgesTile earned={(badges ?? []).length} total={BADGES.length} wide={!myLeague} />
      </div>

      <FriendsPanel
        today={friendsToday ?? []}
        ranking={ranking ?? []}
        meId={profile.id}
        shareToday={profile.share_today}
        friendCount={Math.max((ranking ?? []).length - 1, 0)}
      />

      <GroupsToday groups={groupsToday ?? []} />

      <NewBadgeDialog keys={newBadgeKeys} />
      {rankUp && <RankUpDialog rank={rank.current.index} />}
      <TourHost
        stage={profile.tour_stage}
        hasChains={chains.length > 0}
        blocked={newBadgeKeys.length > 0 || rankUp}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Zincirlerin{" "}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              {chains.length}/{limit}
            </span>
          </h2>
          {!atLimit && chains.length > 0 && (
            <Link
              href="/chains/new"
              data-tour="create-chain"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-sm font-medium outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LuPlus className="size-4" aria-hidden />
              Yeni
            </Link>
          )}
        </div>

        {chains.length === 0 ? (
          <div
            className="space-y-4 rounded-3xl border border-dashed p-6 text-center"
            style={{ backgroundColor: "color-mix(in oklab, var(--card) 70%, transparent)" }}
          >
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/5 text-muted-foreground">
              <LuLink2 className="size-7" aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-lg font-semibold">İlk zincirini başlat</p>
              <p className="text-sm text-muted-foreground">
                Bir alışkanlık seç, her gün bir halka ekle ve zinciri kırma.
              </p>
            </div>
            <Button
              data-tour="create-chain"
              size="lg"
              className="h-12 w-full rounded-xl text-base"
              render={<Link href="/chains/new" />}
              nativeButton={false}
            >
              Zincir oluştur
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {chains.map((chain, i) => (
              <ChainCard
                key={chain.id}
                chain={chain}
                doneToday={doneFlags[i]}
                jokersUsed={jokersUsed.get(chain.id) ?? 0}
                jokerUsedYesterday={jokerYesterday.has(chain.id)}
                weekDone={weekDone[i]}
                weekGoal={weekGoals[i]}
              />
            ))}
          </div>
        )}

        {atLimit && (
          <p className="rounded-2xl border border-dashed p-4 text-center text-sm text-muted-foreground">
            {profile.plan === "max"
              ? `En fazla ${limit} aktif zincirin olabilir. Yeni zincir için birini arşivle.`
              : `${profile.plan === "pro" ? "Pro" : "Ücretsiz"} planda ${limit} zincir hakkın var. Daha fazlası için planını yükseltmen gerekir (yakında).`}
          </p>
        )}
      </section>
    </>
  );
}
