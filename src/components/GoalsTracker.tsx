import { useEffect, useRef, useState } from "react";
import {
  Goal, GoalStatus, MAX_GOALS, MAX_GOAL_TEXT, isOverdue, loadGoals, newGoalId, progress, saveGoals, sortGoals, todayStr,
} from "../lib/goals";

// متتبّع الأهداف: نص + تاريخ مستهدف + حالة (✓ أُنجز / ✗ لم يتحقق). خاص بمالك البطاقة.
// hideIfNotOwner: في صفحة الهدية العامة لا يظهر شيء لغير المالك.
export default function GoalsTracker({
  serial, collapsible = false, hideIfNotOwner = false,
}: { serial: string; collapsible?: boolean; hideIfNotOwner?: boolean }) {
  const [state, setState] = useState<"loading" | "ok" | "none" | "error">("loading");
  const [goals, setGoals] = useState<Goal[]>([]);
  const [open, setOpen] = useState(!collapsible);
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [msg, setMsg] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    loadGoals(serial).then((r) => {
      if (!alive) return;
      if (r.state === "ok") { setGoals(r.goals); setState("ok"); } else setState(r.state);
    });
    return () => { alive = false; window.clearTimeout(timer.current); };
  }, [serial]);

  const flash = (t: string) => {
    setMsg(t);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(""), 3000);
  };

  // يحفظ فوراً؛ إن فشل يعيد الحالة السابقة
  const commit = async (next: Goal[]) => {
    const prev = goals;
    setGoals(next);
    const ok = await saveGoals(serial, next);
    if (!ok) { setGoals(prev); flash("تعذّر الحفظ، حاول مرة أخرى"); }
  };

  const add = () => {
    const t = text.trim().slice(0, MAX_GOAL_TEXT);
    if (!t) return;
    if (goals.length >= MAX_GOALS) { flash(`الحد الأقصى ${MAX_GOALS} هدفاً`); return; }
    commit([...goals, { id: newGoalId(), text: t, due, status: "open" }]);
    setText("");
    setDue("");
  };
  const setStatus = (id: string, status: GoalStatus) =>
    commit(goals.map((g) => (g.id === id ? { ...g, status: g.status === status ? "open" : status } : g)));
  const remove = (id: string) => commit(goals.filter((g) => g.id !== id));

  if (state === "loading") return null;
  if (state === "none" || (state === "error" && hideIfNotOwner)) return null;
  if (state === "error") {
    return (
      <p dir="rtl" style={{ fontSize: 12.5, color: "var(--muted-foreground)", padding: "0 14px 12px", margin: 0 }}>
        🎯 الأهداف غير مفعّلة بعد (شغّلي ملف gift-goals.sql في Supabase).
      </p>
    );
  }

  const today = todayStr();
  const p = progress(goals);
  const shown = sortGoals(goals);

  const card: React.CSSProperties = {
    background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 14, textAlign: "right",
  };
  const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, fontFamily: "inherit", fontSize: 14,
    background: "var(--card-elevated, var(--card))", border: "1px solid var(--border-strong)", color: "var(--foreground)",
  };
  const circle = (active: boolean, color: string): React.CSSProperties => ({
    width: 34, height: 34, borderRadius: "50%", cursor: "pointer", fontSize: 16, fontWeight: 700, fontFamily: "inherit",
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0,
    background: active ? color : "transparent", color: active ? "#fff" : color, border: `1.5px solid ${color}`,
  });

  const header = (
    <button
      type="button"
      onClick={collapsible ? () => setOpen((o) => !o) : undefined}
      aria-expanded={open}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", padding: 0,
        cursor: collapsible ? "pointer" : "default", fontFamily: "inherit", color: "var(--foreground)", textAlign: "start",
      }}
    >
      <span style={{ fontSize: 18 }}>🎯</span>
      <span style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>أهدافي</span>
      {p.total > 0 && <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{p.done} من {p.total}</span>}
      {collapsible && <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{open ? "▲" : "▼"}</span>}
    </button>
  );

  return (
    <div dir="rtl" style={collapsible ? { padding: "0 14px 12px" } : { width: "100%", marginBottom: 18 }}>
      <div style={card}>
        {header}
        {open && (
          <>
            {p.total > 0 && (
              <div
                role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}
                style={{ height: 8, borderRadius: 6, background: "var(--border)", margin: "12px 0", overflow: "hidden" }}
              >
                <div style={{ width: `${p.pct}%`, height: "100%", background: "var(--primary)", transition: "width .3s" }} />
              </div>
            )}

            {goals.length === 0 && (
              <p style={{ color: "var(--muted-foreground)", fontSize: 13.5, lineHeight: 1.8, margin: "10px 0" }}>
                أضف أول هدف لك أدناه، مع تاريخ مستهدف إن أردت.
              </p>
            )}

            {shown.map((g) => {
              const late = isOverdue(g, today);
              return (
                <div
                  key={g.id}
                  style={{
                    display: "flex", alignItems: "center", gap: 8, padding: "10px 0", borderTop: "1px solid var(--border)",
                    opacity: g.status === "open" ? 1 : 0.75,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: 14.5, lineHeight: 1.7, wordBreak: "break-word",
                      textDecoration: g.status === "done" ? "line-through" : "none",
                    }}>
                      {g.text}
                    </div>
                    {(g.due || g.status !== "open") && (
                      <div style={{ fontSize: 12, marginTop: 2, color: late ? "#ef4444" : "var(--muted-foreground)" }}>
                        {g.due && <span dir="ltr">{g.due}</span>}
                        {late && " · تجاوز الموعد"}
                        {g.status === "done" && " · أُنجز ✓"}
                        {g.status === "missed" && " · لم يتحقق"}
                      </div>
                    )}
                  </div>
                  <button type="button" aria-label="أُنجز" title="أُنجز" onClick={() => setStatus(g.id, "done")} style={circle(g.status === "done", "#22c55e")}>✓</button>
                  <button type="button" aria-label="لم يتحقق" title="لم يتحقق" onClick={() => setStatus(g.id, "missed")} style={circle(g.status === "missed", "#ef4444")}>✗</button>
                  <button
                    type="button" aria-label="حذف" title="حذف" onClick={() => remove(g.id)}
                    style={{ background: "none", border: "none", cursor: "pointer", fontSize: 15, color: "var(--muted-foreground)", padding: 4 }}
                  >
                    🗑
                  </button>
                </div>
              );
            })}

            <div style={{ borderTop: "1px solid var(--border)", marginTop: 6, paddingTop: 12, display: "grid", gap: 8 }}>
              <input
                value={text} maxLength={MAX_GOAL_TEXT} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") add(); }}
                placeholder="ما الهدف الذي تريد إنجازه؟" style={input}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="date" value={due} onChange={(e) => setDue(e.target.value)} min={today}
                  aria-label="التاريخ المستهدف" style={{ ...input, direction: "ltr", flex: 1 }}
                />
                <button
                  type="button" onClick={add} disabled={!text.trim()}
                  style={{
                    padding: "0 18px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "inherit",
                    background: "var(--primary)", color: "#000", fontWeight: 700, opacity: text.trim() ? 1 : 0.5,
                  }}
                >
                  إضافة
                </button>
              </div>
            </div>
            {msg && <p style={{ fontSize: 12.5, color: "#ef4444", margin: "8px 0 0" }}>{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}
