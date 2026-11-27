"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function markBadgesSeen() {
  if (!(await getUserId())) return;
  const supabase = await createClient();
  await supabase.rpc("mark_badges_seen");
  // Önbellekteki ana sayfada "yeni rozet" penceresi tekrar açılmasın.
  revalidatePath("/");
}
