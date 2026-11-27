export { cn } from "cn"

// Diziyi en fazla `size` elemanlı parçalara böler (ör. uzun .in() filtrelerini bölmek için).
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
