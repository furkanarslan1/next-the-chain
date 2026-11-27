import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Oturumu Supabase Auth sunucusuna sorarak doğrular (ağ turu; iptal edilmiş oturumu da yakalar).
// Sadece RLS'i aşan (service role) kritik işlemlerde kullan: örn. hesap silme.
export async function getUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// Oturumdaki kullanıcının kimliği. JWT yerelde doğrulanır (ağ turu yok).
// Veritabanı her istekte JWT'yi yeniden doğrular ve yetkiyi RLS / auth.uid() ile zorlar;
// bu yüzden kullanıcı token'ıyla çalışan okuma ve yazmalar için yeterlidir.
export async function getUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

// Giriş yapmış ve kullanıcı adı seçmiş kullanıcının profilini döndürür; değilse yönlendirir.
export async function requireProfile() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, avatar_url, timezone, total_completed, plan, discoverable, reminders_enabled, reminder_hour, league_visible, risk_reminders_enabled, notify_social, notify_league, share_today, tour_stage, pwa_installed_at, active_days, rank_seen, league_tier",
    )
    .eq("id", userId)
    .single();

  if (!profile?.username) redirect("/onboarding");
  return { profile };
}
