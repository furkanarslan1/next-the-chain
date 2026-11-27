import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BottomNav } from "@/components/bottom-nav";
import { CancelInviteButton } from "@/components/cancel-invite-button";
import { GroupInvite } from "@/components/group-invite";
import { GroupManage } from "@/components/group-manage";
import { ReportUser } from "@/components/report-user";
import { getFriends } from "@/lib/friends";
import { RankMini } from "@/components/profile/rank-avatar";
import { requireProfile } from "@/lib/auth";
import { rankFor } from "@/lib/ranks";
import { createClient } from "@/lib/supabase/server";

export default function GroupPage(props: PageProps<"/groups/[id]">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-8 pb-28">
        <Link
          href="/groups"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Geri
        </Link>
        <Suspense fallback={<ListSkeleton />}>
          <GroupContent params={props.params} />
        </Suspense>
      </main>
      <BottomNav active="groups" />
    </>
  );
}

const STATE_LABEL: Record<string, string> = {
  done: "Bugün tamam",
  pending: "Bugün bekliyor",
};

async function GroupContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const { profile } = await requireProfile();
  const supabase = await createClient();

  const [standings, groups] = await Promise.all([
    supabase.rpc("group_standings", { p_group_id: id }),
    supabase.rpc("my_groups"),
  ]);
  const group = (groups.data ?? []).find((g) => g.group_id === id);
  if (standings.error || !group) notFound();

  const rows = standings.data ?? [];
  // Sadece sahip için: bekleyen davetler ve davet edilebilir arkadaşlar (paralel).
  const [pending, friends] = group.is_owner
    ? await Promise.all([
        supabase
          .rpc("group_pending_invites", { p_group_id: id })
          .then(({ data }) => data ?? []),
        getFriends(profile.id),
      ])
    : [[], []];
  const taken = new Set([
    ...rows.map((r) => r.member_id),
    ...pending.map((p) => p.member_id),
  ]);
  const invitable = friends.filter((f) => !taken.has(f.id));
  const active = rows.filter((r) => r.state !== "broken");
  const failed = rows.filter((r) => r.state === "broken");

  return (
    <>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold" style={{ color: group.color }}>
          {group.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {group.member_count} üye · Her üyenin zinciri kendisine ait
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-medium">Sıralama</h2>
        <ol className="divide-y rounded-xl border">
          {active.map((row, i) => (
            <li
              key={row.member_id}
              className={`flex items-center gap-3 p-3 ${
                row.member_id === profile.id ? "bg-muted/60" : ""
              }`}
            >
              <span className="w-6 text-center text-sm tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <RankMini rank={rankFor(row.member_active_days).current.index} name={rankFor(row.member_active_days).current.name} size={30} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  @{row.member_username}
                  {row.member_id === profile.id && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      sen
                    </span>
                  )}
                </p>
                <p
                  className={`text-xs ${
                    row.state === "done"
                      ? "text-emerald-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {STATE_LABEL[row.state]}
                </p>
              </div>
              <span className="text-sm tabular-nums">
                {row.chain_length} halka
              </span>
              {row.member_id !== profile.id && row.member_username && (
                <ReportUser
                  userId={row.member_id}
                  username={row.member_username}
                />
              )}
            </li>
          ))}
        </ol>
      </section>

      {failed.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-medium">Yeniden başlayacaklar</h2>
          <ul className="divide-y rounded-xl border border-amber-500/30">
            {failed.map((row) => (
              <li
                key={row.member_id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <span className="truncate font-medium">
                  @{row.member_username}
                  {row.member_id === profile.id && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      sen
                    </span>
                  )}
                </span>
                <span className="text-xs text-amber-300/90">
                  Zinciri kırıldı · En uzun {row.best_chain_length}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-medium">Bekleyen davetler</h2>
          <ul className="divide-y rounded-xl border">
            {pending.map((invite) => (
              <li
                key={invite.member_id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <span className="truncate font-medium">
                  @{invite.member_username}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  Yanıt bekliyor
                  <CancelInviteButton
                    groupId={id}
                    userId={invite.member_id}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {group.is_owner && <GroupInvite groupId={id} friends={invitable} />}

      <GroupManage groupId={id} isOwner={group.is_owner} />
    </>
  );
}
