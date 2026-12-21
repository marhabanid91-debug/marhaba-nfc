import { Board, progress, sortGoals } from "./goals";

// مشاركة لوحة الأهداف: صورة جاهزة (أو نص إن لم يدعم الجهاز مشاركة الصور)

const W = 1080;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function boardText(board: Board): string {
  const p = progress(board.goals);
  const mark = (s: string) => (s === "done" ? "✅" : s === "missed" ? "❌" : "⬜");
  const rows = sortGoals(board.goals).map((g) => `${mark(g.status)} ${g.text}${g.due ? ` (${g.due})` : ""}`);
  return `🎯 ${board.title || "أهدافي"}\n\n${rows.join("\n")}\n\n${p.done} من ${p.total} تحقّق\n— مرحبا NFC`;
}

export async function boardImage(board: Board): Promise<Blob | null> {
  try {
    const goals = sortGoals(board.goals).slice(0, 14);
    const p = progress(board.goals);
    const font = (s: number, w = 400) => `${w} ${s}px Cairo, Tahoma, Arial, sans-serif`;
    const probe = document.createElement("canvas").getContext("2d")!;
    probe.font = font(36);
    const items = goals.map((g) => ({ g, lines: wrap(probe, g.text, W - 260) }));
    const bodyH = items.reduce((a, it) => a + it.lines.length * 52 + 34, 0);
    const H = Math.max(900, 330 + bodyH + 150);
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d")!;
    ctx.direction = "rtl"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    const g1 = ctx.createLinearGradient(0, 0, W, H);
    g1.addColorStop(0, "#fff1f5"); g1.addColorStop(1, "#fde2ec");
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#c2185b"; ctx.fillRect(0, 0, W, 14);

    ctx.fillStyle = "#7a1040"; ctx.font = font(60, 800);
    ctx.fillText(`🎯 ${board.title || "أهدافي"}`, W - 70, 120);
    // شريط التقدم
    ctx.fillStyle = "#f3c4d6"; ctx.fillRect(70, 190, W - 140, 22);
    ctx.fillStyle = "#c2185b"; ctx.fillRect(70 + (W - 140) * (1 - p.pct / 100), 190, (W - 140) * (p.pct / 100), 22);
    ctx.fillStyle = "#7a1040"; ctx.font = font(30); ctx.fillText(`${p.done} من ${p.total} تحقّق`, W - 70, 250);

    let y = 320;
    for (const { g, lines } of items) {
      const h = lines.length * 52 + 34;
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(60, y, W - 120, h - 10);
      ctx.font = font(36, g.status === "done" ? 400 : 600);
      ctx.fillStyle = g.status === "done" ? "#8a6a78" : "#3a0f24";
      lines.forEach((ln, i) => ctx.fillText(ln, W - 170, y + 36 + i * 52));
      ctx.font = font(40); ctx.fillStyle = "#c2185b"; ctx.textAlign = "center";
      ctx.fillText(g.status === "done" ? "✓" : g.status === "missed" ? "✗" : "○", W - 110, y + (h - 10) / 2);
      ctx.textAlign = "right";
      if (g.due) { ctx.font = font(24); ctx.fillStyle = "#9a5a74"; ctx.textAlign = "left"; ctx.fillText(g.due, 90, y + (h - 10) / 2); ctx.textAlign = "right"; }
      y += h;
    }
    if (board.goals.length > goals.length) {
      ctx.font = font(28); ctx.fillStyle = "#7a1040"; ctx.fillText(`و${board.goals.length - goals.length} أهداف أخرى…`, W - 70, y + 20);
    }
    ctx.font = font(28, 600); ctx.fillStyle = "#c2185b"; ctx.textAlign = "center";
    ctx.fillText("مرحبا NFC · marhabanid.com", W / 2, H - 50);
    return await new Promise((res) => c.toBlob((b) => res(b), "image/png"));
  } catch { return null; }
}

/** يشارك الصورة عبر قائمة المشاركة؛ وإلا يحمّلها؛ وإلا يشارك نصاً. يعيد رسالة قصيرة للمستخدم. */
export async function shareBoard(board: Board): Promise<string> {
  const text = boardText(board);
  const blob = await boardImage(board);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (blob) {
      const file = new File([blob], "my-goals.png", { type: "image/png" });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: `🎯 ${board.title || "أهدافي"}` });
        return "";
      }
    }
    if (nav.share) { await nav.share({ text }); return ""; }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return "";
  }
  if (blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "my-goals.png"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return "تم تنزيل صورة أهدافك، شاركيها من المعرض";
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  return "";
}
