import { useEffect, useRef, useState } from "react";
import {
  Board, Goal, GoalStatus, MAX_GOALS, MAX_GOAL_TEXT, MAX_TITLE, cleanImageUrl, isOverdue, loadGoals, newGoalId,
  parseGoalLines, progress, saveGoals, sortGoals, todayStr, uploadBoardImage,
} from "../lib/goals";
import { toEmbed } from "../lib/gift";
import { shareBoard } from "../lib/shareGoals";

// لوحة أهداف العام: عنوان + صورة اختيارية (رفع أو رابط) + جدول أهداف (نص + موعد + ✓/✗). خاصة بمالك البطاقة.
// hideIfNotOwner: في صفحة الهدية العامة لا يظهر شيء لغير المالك.
export default function GoalsTracker({
  serial, collapsible = false, hideIfNotOwner = false, publicImage = null, publicTitle = null, onLogin,
}: {
  /** فارغ = لوحتي الشخصية الدائمة */
  serial: string; collapsible?: boolean; hideIfNotOwner?: boolean;
  /** صورة/عنوان اللوحة العامّان: يراهما أي شخص يمسح الباركود. الأهداف تبقى للمالك فقط. */
  publicImage?: string | null; publicTitle?: string | null;
  /** إن وُجد يظهر زر «هذه لوحتي؟ سجّلي الدخول» لغير المسجّلين */
  onLogin?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ok" | "none" | "error">("loading");
  const [board, setBoard] = useState<Board>({ title: "", image: "", goals: [] });
  const [open, setOpen] = useState(!collapsible);
  const personal = !serial;
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkDue, setBulkDue] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [linkMode, setLinkMode] = useState(false);
  const [linkVal, setLinkVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");
  const [msg, setMsg] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadGoals(serial).then((r) => {
      if (!alive) return;
      if (r.state === "ok") { setBoard(r.board); setTitleDraft(r.board.title); setState("ok"); } else setState(r.state);
    });
    return () => { alive = false; window.clearTimeout(timer.current); };
  }, [serial]);

  const flash = (t: string) => {
    setMsg(t);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(""), 4000);
  };

  // يحفظ فوراً؛ إن فشل يعيد الحالة السابقة
  const commit = async (next: Board): Promise<boolean> => {
    const prev = board;
    setBoard(next);
    const ok = await saveGoals(serial, next);
    if (!ok) { setBoard(prev); flash("تعذّر الحفظ، حاول مرة أخرى"); }
    return ok;
  };

  const goals = board.goals;
  const setGoals = (g: Goal[]) => commit({ ...board, goals: g });

  const add = () => {
    const t = text.trim().slice(0, MAX_GOAL_TEXT);
    if (!t) return;
    if (goals.length >= MAX_GOALS) { flash(`الحد الأقصى ${MAX_GOALS} هدفاً`); return; }
    setGoals([...goals, { id: newGoalId(), text: t, due, status: "open" }]);
    setText("");
    setDue("");
  };
  const addBulk = () => {
    const room = MAX_GOALS - goals.length;
    const list = parseGoalLines(bulkText, bulkDue);
    if (!list.length) return;
    if (room <= 0) { flash(`الحد الأقصى ${MAX_GOALS} هدفاً`); return; }
    setGoals([...goals, ...list.slice(0, room)]);
    if (list.length > room) flash(`أُضيف ${room} فقط (الحد الأقصى ${MAX_GOALS})`);
    setBulkText("");
    setBulkDue("");
    setBulk(false);
  };
  const setStatus = (id: string, status: GoalStatus) =>
    setGoals(goals.map((g) => (g.id === id ? { ...g, status: g.status === status ? "open" : status } : g)));
  const remove = (id: string) => setGoals(goals.filter((g) => g.id !== id));
  const saveEdit = () => {
    const t = editVal.trim().slice(0, MAX_GOAL_TEXT);
    if (editId && t) setGoals(goals.map((g) => (g.id === editId ? { ...g, text: t } : g)));
    setEditId(null);
  };
  const saveTitle = () => {
    const t = titleDraft.trim().slice(0, MAX_TITLE);
    if (t !== board.title) commit({ ...board, title: t });
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    const r = await uploadBoardImage(serial, f);
    if (!r.ok) {
      setBusy(false);
      flash(
        r.reason === "size" ? "الصورة كبيرة جداً (الحد 12 ميغابايت)"
        : r.reason === "type" ? "اختر ملف صورة"
        : r.reason === "decode" ? "تعذّرت قراءة الصورة، جرّب صورة JPG أو PNG"
        : r.reason === "auth" ? "سجّل الدخول أولاً"
        : "تعذّر رفع الصورة، حاول مرة أخرى",
      );
      return;
    }
    await commit({ ...board, image: r.url });
    setBusy(false);
  };
  const saveLink = async () => {
    const u = cleanImageUrl(linkVal);
    const k = u ? toEmbed(u).kind : "none";
    if (!u || (k !== "image" && k !== "iframe")) {
      flash("استخدم رابط صورة مباشر (jpg/png/webp) أو ملف من غوغل درايف بصيغة «أي شخص لديه الرابط»");
      return;
    }
    if (await commit({ ...board, image: u })) { setLinkMode(false); setLinkVal(""); }
  };

  if (state === "loading") return null;
  if (state === "none" || (state === "error" && hideIfNotOwner)) {
    const img = cleanImageUrl(publicImage);
    const pe = img ? toEmbed(img) : { kind: "none" as const };
    const title = (publicTitle || "").trim();
    if (!title && pe.kind === "none" && !onLogin) return null;
    return (
      <div dir="rtl" style={{ width: "100%", marginBottom: 18 }}>
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 14, textAlign: "center" }}>
          {title && <div style={{ fontWeight: 700, fontSize: 16, marginBottom: pe.kind !== "none" ? 10 : 0 }}>🎯 {title}</div>}
          {pe.kind === "image" && (
            <img src={pe.src} alt={title || "لوحة الأهداف"} style={{ width: "100%", maxHeight: 420, objectFit: "cover", borderRadius: 12, display: "block" }} />
          )}
          {pe.kind === "iframe" && (
            <iframe src={pe.src} title={title || "لوحة الأهداف"} loading="lazy" allowFullScreen
              style={{ width: "100%", border: 0, borderRadius: 12, aspectRatio: "4 / 3", background: "#000", display: "block" }} />
          )}
          {onLogin && (
            <button
              type="button" onClick={onLogin}
              style={{
                marginTop: title || pe.kind !== "none" ? 12 : 0, width: "100%", padding: "11px 14px", borderRadius: 10, cursor: "pointer",
                fontFamily: "inherit", fontSize: 13.5, fontWeight: 600, background: "transparent",
                color: "var(--primary)", border: "1px solid var(--primary)",
              }}
            >
              🔐 هذه لوحتي؟ سجّلي الدخول لفتح أهدافي
            </button>
          )}
        </div>
      </div>
    );
  }
  if (state === "error") {
    return (
      <p dir="rtl" style={{ fontSize: 12.5, color: "var(--muted-foreground)", padding: "0 14px 12px", margin: 0 }}>
        🎯 الأهداف غير مفعّلة بعد (شغّلي ملفات SQL الخاصة بالأهداف في Supabase).
      </p>
    );
  }

  const today = todayStr();
  const p = progress(goals);
  const shown = sortGoals(goals);
  const embed = board.image ? toEmbed(board.image) : { kind: "none" as const };

  const card: React.CSSProperties = {
    background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 14, textAlign: "right",
  };
  const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, fontFamily: "inherit", fontSize: 14,
    background: "var(--card-elevated, var(--card))", border: "1px solid var(--border-strong)", color: "var(--foreground)",
  };
  const smallBtn: React.CSSProperties = {
    padding: "9px 12px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
    background: "var(--card-elevated, var(--card))", border: "1px solid var(--border-strong)", color: "var(--foreground)",
  };
  const primaryBtn: React.CSSProperties = {
    padding: "0 18px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "inherit",
    background: "var(--primary)", color: "#000", fontWeight: 700,
  };
  const circle = (active: boolean, color: string): React.CSSProperties => ({
    width: 28, height: 28, borderRadius: "50%", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit",
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0,
    background: active ? color : "transparent", color: active ? "#fff" : color, border: `1.5px solid ${color}`,
  });
  const cols = "minmax(0,1fr) 78px 62px 22px";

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
      <span style={{ flex: 1, fontWeight: 700, fontSize: 15, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {board.title || (personal ? "أهدافي" : "أهداف الهدية")}
      </span>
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
            {/* عنوان اللوحة */}
            <input
              value={titleDraft} maxLength={MAX_TITLE} onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={saveTitle} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              placeholder={personal ? "عنوان لوحتي، مثل: أهداف 2027" : "عنوان اللوحة، مثل: أهداف 2027"} aria-label="عنوان اللوحة"
              style={{ ...input, marginTop: 12, fontWeight: 700 }}
            />

            {/* صورة اللوحة */}
            <div style={{ marginTop: 10 }}>
              {embed.kind === "image" && (
                <img src={embed.src} alt="صورة اللوحة" style={{ width: "100%", maxHeight: 340, objectFit: "cover", borderRadius: 12, display: "block" }} />
              )}
              {embed.kind === "iframe" && (
                <iframe
                  src={embed.src} title="صورة اللوحة" loading="lazy" allowFullScreen
                  style={{ width: "100%", border: 0, borderRadius: 12, aspectRatio: "4 / 3", background: "#000", display: "block" }}
                />
              )}
              {embed.kind === "none" && !linkMode && (
                <div style={{ border: "1px dashed var(--border-strong)", borderRadius: 12, padding: 12, textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 8 }}>🖼 أضف صورة للوحتك (اختياري)</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} style={{ ...smallBtn, flex: 1 }}>
                      {busy ? "جارٍ الرفع…" : "📷 رفع صورة"}
                    </button>
                    <button type="button" onClick={() => setLinkMode(true)} style={{ ...smallBtn, flex: 1 }}>🔗 إضافة رابط</button>
                  </div>
                </div>
              )}
              {embed.kind !== "none" && (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} style={{ ...smallBtn, flex: 1 }}>
                    {busy ? "جارٍ الرفع…" : "📷 تغيير الصورة"}
                  </button>
                  <button type="button" onClick={() => { setLinkMode(true); setLinkVal(board.image); }} style={{ ...smallBtn, flex: 1 }}>🔗 رابط</button>
                  <button type="button" onClick={() => commit({ ...board, image: "" })} style={smallBtn} aria-label="حذف الصورة">🗑</button>
                </div>
              )}
              {linkMode && (
                <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                  <input
                    value={linkVal} onChange={(e) => setLinkVal(e.target.value)} placeholder="https://…" dir="ltr"
                    style={{ ...input, direction: "ltr" }}
                  />
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" onClick={saveLink} style={{ ...primaryBtn, flex: 1, padding: "10px 0" }}>حفظ الرابط</button>
                    <button type="button" onClick={() => { setLinkMode(false); setLinkVal(""); }} style={smallBtn}>إلغاء</button>
                  </div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} style={{ display: "none" }} />
            </div>

            {goals.length > 0 && (
              <button
                type="button" onClick={async () => { const m = await shareBoard(board); if (m) flash(m); }}
                style={{ ...smallBtn, width: "100%", marginTop: 12, background: "transparent", color: "var(--primary)", borderColor: "var(--primary)" }}
              >
                📤 مشاركة أهدافي
              </button>
            )}

            {/* شريط التقدم */}
            {p.total > 0 && (
              <div
                role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}
                style={{ height: 8, borderRadius: 6, background: "var(--border)", margin: "14px 0 6px", overflow: "hidden" }}
              >
                <div style={{ width: `${p.pct}%`, height: "100%", background: "var(--primary)", transition: "width .3s" }} />
              </div>
            )}

            {/* جدول الأهداف */}
            {goals.length === 0 ? (
              <p style={{ color: "var(--muted-foreground)", fontSize: 13.5, lineHeight: 1.8, margin: "12px 0" }}>
                أضف أهدافك للعام: هدفاً هدفاً، أو عدة أهداف دفعة واحدة، مع موعد لكل هدف إن أردت.
              </p>
            ) : (
              <div style={{ marginTop: 10 }}>
                <div style={{
                  display: "grid", gridTemplateColumns: cols, gap: 6, padding: "6px 0", fontSize: 11.5,
                  color: "var(--muted-foreground)", borderBottom: "1px solid var(--border-strong)",
                }}>
                  <span>الهدف</span><span>الموعد</span><span style={{ textAlign: "center" }}>الحالة</span><span />
                </div>
                {shown.map((g) => {
                  const late = isOverdue(g, today);
                  return (
                    <div
                      key={g.id}
                      style={{
                        display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center", padding: "9px 0",
                        borderBottom: "1px solid var(--border)", opacity: g.status === "open" ? 1 : 0.75,
                      }}
                    >
                      {editId === g.id ? (
                        <input
                          autoFocus value={editVal} maxLength={MAX_GOAL_TEXT} onChange={(e) => setEditVal(e.target.value)}
                          onBlur={saveEdit} onKeyDown={(e) => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditId(null); }}
                          style={{ ...input, padding: "7px 9px", fontSize: 13.5 }}
                        />
                      ) : (
                        <span
                          onClick={() => { setEditId(g.id); setEditVal(g.text); }}
                          title="اضغط للتعديل"
                          style={{
                            fontSize: 14, lineHeight: 1.6, wordBreak: "break-word", cursor: "text",
                            textDecoration: g.status === "done" ? "line-through" : "none",
                          }}
                        >
                          {g.text}
                        </span>
                      )}
                      <span dir="ltr" style={{ fontSize: 11.5, textAlign: "right", color: late ? "#ef4444" : "var(--muted-foreground)" }}>
                        {g.due || "—"}
                        {late && <div style={{ fontSize: 10.5, direction: "rtl" }}>تجاوز</div>}
                      </span>
                      <span style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                        <button type="button" aria-label="أُنجز" title="أُنجز" onClick={() => setStatus(g.id, "done")} style={circle(g.status === "done", "#22c55e")}>✓</button>
                        <button type="button" aria-label="لم يتحقق" title="لم يتحقق" onClick={() => setStatus(g.id, "missed")} style={circle(g.status === "missed", "#ef4444")}>✗</button>
                      </span>
                      <button
                        type="button" aria-label="حذف" title="حذف" onClick={() => remove(g.id)}
                        style={{ background: "none", border: "none", cursor: "pointer", fontSize: 14, color: "var(--muted-foreground)", padding: 0 }}
                      >
                        🗑
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* إضافة هدف */}
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {!bulk ? (
                <>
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
                    <button type="button" onClick={add} disabled={!text.trim()} style={{ ...primaryBtn, opacity: text.trim() ? 1 : 0.5 }}>
                      إضافة
                    </button>
                  </div>
                  <button type="button" onClick={() => setBulk(true)} style={{ ...smallBtn, background: "transparent", color: "var(--primary)", borderColor: "var(--primary)" }}>
                    ➕ إضافة عدة أهداف دفعة واحدة
                  </button>
                </>
              ) : (
                <>
                  <textarea
                    value={bulkText} onChange={(e) => setBulkText(e.target.value)} rows={6}
                    placeholder={"اكتب كل هدف في سطر:\nإنهاء دورة التصميم\nتأسيس المشروع نظامياً\nقراءة 12 كتاباً"}
                    style={{ ...input, resize: "vertical", lineHeight: 1.8 }}
                  />
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 12.5, color: "var(--muted-foreground)", flexShrink: 0 }}>موعد للجميع (اختياري)</span>
                    <input
                      type="date" value={bulkDue} onChange={(e) => setBulkDue(e.target.value)} min={today}
                      aria-label="موعد للجميع" style={{ ...input, direction: "ltr", flex: 1 }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button" onClick={addBulk} disabled={!bulkText.trim()}
                      style={{ ...primaryBtn, flex: 1, padding: "11px 0", opacity: bulkText.trim() ? 1 : 0.5 }}
                    >
                      إضافة الكل
                    </button>
                    <button type="button" onClick={() => { setBulk(false); setBulkText(""); setBulkDue(""); }} style={smallBtn}>إلغاء</button>
                  </div>
                </>
              )}
            </div>
            {msg && <p style={{ fontSize: 12.5, color: "var(--muted-foreground)", margin: "8px 0 0", lineHeight: 1.7 }}>{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}
