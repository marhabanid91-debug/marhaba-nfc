import { supabase } from "./supabase";
import { deviceId } from "./stats";

export type AlertKind = "scan" | "found" | "lost";

export interface AlertRow {
  id: string;
  identity_id: string;
  kind: AlertKind;
  lat: number | null;
  lng: number | null;
  created_at: string;
  seen: boolean;
}

const sentScan = new Set<string>();

/** إرسال تنبيه للأهل. لا يرمي أخطاء أبداً. المسح التلقائي مرة واحدة لكل تحميل. */
export function reportAlert(kind: AlertKind, identityId: string | null | undefined, coords?: { lat: number; lng: number } | null) {
  if (!identityId) return;
  if (kind === "scan") {
    if (sentScan.has(identityId)) return;
    sentScan.add(identityId);
  }
  void Promise.resolve(
    supabase.rpc("report_alert", {
      p_identity: identityId,
      p_kind: kind,
      p_lat: coords?.lat ?? null,
      p_lng: coords?.lng ?? null,
      p_device: deviceId(),
    })
  ).catch(() => {});
}

/** الموقع اختياري: يرجع null إن لم يسمح صاحب الجهاز أو انتهت المهلة */
export function getCoords(timeout = 8000): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout }
    );
  });
}

export async function loadAlerts(limit = 30): Promise<AlertRow[]> {
  try {
    const { data, error } = await supabase
      .from("alerts")
      .select("id, identity_id, kind, lat, lng, created_at, seen")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as AlertRow[];
  } catch {
    return [];
  }
}

export async function markAllSeen(): Promise<void> {
  try {
    await supabase.from("alerts").update({ seen: true }).eq("seen", false);
  } catch {}
}

export async function clearAlerts(): Promise<void> {
  try {
    await supabase.from("alerts").delete().not("id", "is", null);
  } catch {}
}
