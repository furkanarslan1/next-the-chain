"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { deleteGroup, leaveGroup } from "@/app/groups/actions";

export function GroupManage({
  groupId,
  isOwner,
}: {
  groupId: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);

  function run() {
    setError(undefined);
    startTransition(async () => {
      const result = await (isOwner ? deleteGroup : leaveGroup)(groupId);
      if (!result.ok) return setError(result.error);
      router.push("/groups");
    });
  }

  return (
    <div className="space-y-2">
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={isOwner ? "Grubu sil" : "Gruptan ayrıl"}
        description={
          isOwner
            ? "Grup silinecek. Üyelerin zincirleri normal zincir olarak kalır."
            : "Gruptan ayrılacaksın. Zincirin normal bir zincir olarak kalır."
        }
        confirmLabel={isOwner ? "Sil" : "Ayrıl"}
        destructive
        onConfirm={run}
      />
      <Button variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
        {isOwner ? "Grubu sil" : "Gruptan ayrıl"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
