// Uygulama geneli kısa bildirimler (toast). Bileşen kaldırılsa da yaşar (ör. arşivlenen zincirin
// kartı ekrandan gidince "Geri al" bildirimi kalır). useSyncExternalStore ile okunur.
export type Toast = {
  id: number;
  message: string;
  tone: "default" | "error";
  action?: { label: string; onClick: () => void };
};

const DURATION_MS = 5000;
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function dismissToast(id: number) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function toast(message: string, options: Omit<Toast, "id" | "message" | "tone"> & { tone?: Toast["tone"] } = {}) {
  const id = nextId++;
  // En fazla 3 bildirim; en eskisi düşer.
  toasts = [...toasts.slice(-2), { id, message, tone: options.tone ?? "default", action: options.action }];
  timers.set(id, setTimeout(() => dismissToast(id), DURATION_MS));
  emit();
  return id;
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getToasts = () => toasts;
const EMPTY: Toast[] = [];
export const getServerToasts = () => EMPTY;
