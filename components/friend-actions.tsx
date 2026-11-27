"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  acceptFriendRequest,
  removeFriendship,
  type FriendResult,
} from "@/app/friends/actions";

type Props = {
  friendshipId: number;
  kind: "incoming" | "outgoing" | "friend";
};

export function FriendActions({ friendshipId, kind }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);

  function run(action: () => Promise<FriendResult>) {
    setError(undefined);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }


  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Arkadaşlıktan çıkar"
        description="Birbirinizin sıralamasını ve bugünkü durumunu artık göremeyeceksiniz. İstersen sonra yeniden istek gönderebilirsin."
        confirmLabel="Çıkar"
        destructive
        onConfirm={() => run(() => removeFriendship(friendshipId))}
      />
      <div className="flex gap-2">
        {kind === "incoming" && (
          <>
            <Button
              size="sm"
              disabled={pending}
              onClick={() => run(() => acceptFriendRequest(friendshipId))}
            >
              Kabul et
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => removeFriendship(friendshipId))}
            >
              Reddet
            </Button>
          </>
        )}
        {kind === "outgoing" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => removeFriendship(friendshipId))}
          >
            İptal et
          </Button>
        )}
        {kind === "friend" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => setConfirming(true)}
          >
            Kaldır
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
