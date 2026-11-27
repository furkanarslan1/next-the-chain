import { describe, expect, it } from "vitest";
import { localDateOf, weekGoalFor } from "@/lib/chains";
import { buildHeatmap, rowsByDay, weeklySummary } from "@/lib/profile-stats";
import { chunk } from "@/lib/utils";

// 2026-10-19 Pazartesi, 2026-10-23 Cuma, 2026-10-25 Pazar.
describe("haftalık hedef (ilk kısmi hafta)", () => {
  const chain = (goal: number | null, started: string | null, length: number) => ({
    goal_per_week: goal,
    streak_started_on: started,
    current_length: length,
  });

  it("günlük zincirde null döner", () => {
    expect(weekGoalFor(chain(null, null, 3), "2026-10-23")).toBeNull();
  });

  it("seri önceki haftalarda başladıysa tam hedeftir", () => {
    expect(weekGoalFor(chain(5, "2026-10-12", 6), "2026-10-23")).toBe(5);
  });

  it("seri Pazartesi başladıysa tam hedeftir", () => {
    expect(weekGoalFor(chain(5, "2026-10-19", 2), "2026-10-23")).toBe(5);
  });

  it("seri hafta ortasında başladıysa kalan günle sınırlanır (veritabanıyla aynı)", () => {
    // Cuma başladı: Cuma, Cumartesi, Pazar = 3 gün kaldı.
    expect(weekGoalFor(chain(5, "2026-10-23", 1), "2026-10-23")).toBe(3);
    expect(weekGoalFor(chain(2, "2026-10-23", 1), "2026-10-24")).toBe(2);
    // Pazar başladı: 1 gün.
    expect(weekGoalFor(chain(6, "2026-10-25", 1), "2026-10-25")).toBe(1);
  });

  it("seri yoksa ilk halkanın bugün ekleneceği varsayılır", () => {
    expect(weekGoalFor(chain(4, null, 0), "2026-10-24")).toBe(2); // Cumartesi
    expect(weekGoalFor(chain(4, "2026-10-12", 0), "2026-10-19")).toBe(4); // kırılmış, bugün Pazartesi
  });

  it("eski kayıtta seri başlangıcı yoksa tam hedef kabul edilir", () => {
    expect(weekGoalFor(chain(3, null, 5), "2026-10-25")).toBe(3);
  });
});

describe("yerel tarih", () => {
  it("UTC zaman damgasını kullanıcının gününe çevirir", () => {
    // UTC'de 22 Ekim 22:30, İstanbul'da (UTC+3) 23 Ekim.
    expect(localDateOf("2026-10-22T22:30:00Z", "Europe/Istanbul")).toBe("2026-10-23");
    expect(localDateOf("2026-10-22T22:30:00Z", "UTC")).toBe("2026-10-22");
    // New York'ta (UTC-4) hâlâ 22 Ekim.
    expect(localDateOf("2026-10-23T02:00:00Z", "America/New_York")).toBe("2026-10-22");
  });
});

describe("ısı haritası satırları", () => {
  // Aynı gün iki satır: biri sıkıştırılmış özetten, biri günlük kayıttan.
  const rows = [
    { hm_day: "2026-10-20", hm_done: 1, hm_joker: 0 },
    { hm_day: "2026-10-20", hm_done: 2, hm_joker: 1 },
    { hm_day: "2026-10-21", hm_done: 1, hm_joker: 0 },
  ];

  it("aynı günün satırlarını toplar, kaybetmez", () => {
    const byDay = rowsByDay(rows);
    expect(byDay.size).toBe(2);
    expect(byDay.get("2026-10-20")).toEqual({ hm_day: "2026-10-20", hm_done: 3, hm_joker: 1 });
  });

  it("ısı haritası ve haftalık özet toplamı kullanır", () => {
    const cell = buildHeatmap(rows, "2026-10-23", 1)[0][1];
    expect(cell.date).toBe("2026-10-20");
    expect(cell.done).toBe(3);
    expect(cell.joker).toBe(true);
    expect(weeklySummary(rows, "2026-10-23").doneThisWeek).toBe(4);
  });
});

describe("parçalara bölme", () => {
  it("diziyi sırayı koruyarak böler", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
    expect(chunk(Array.from({ length: 500 }, (_, i) => i), 100)).toHaveLength(5);
  });
});
