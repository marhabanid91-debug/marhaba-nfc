import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { loadMyGifts, MyGift } from "../lib/gift";
import GoalsTracker from "./GoalsTracker";

// أهدافي: صفحة دائمة لكل مستخدمة. لوحتها الشخصية + لوحات هداياها (إن وُجدت).
export default function MyGoalsScreen() {
  const { supabaseUser, setScreen } = useApp();
  const [gifts, setGifts] = useState<MyGift[]>([]);

  useEffect(() => {
    if (!supabaseUser) return;
    let alive = true;
    loadMyGifts().then((g) => { if (alive) setGifts(g); });
    return () => { alive = false; };
  }, [supabaseUser?.id]);

  return (
    <div className="screen fade-in" dir="rtl">
      <div style={{ padding: "24px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12, background: "rgba(201,168,76,0.15)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
          }}>🎯</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 20 }}>أهدافي</div>
            <div style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>تذكير يصلك في موعد كل هدف الساعة 9 صباحاً</div>
          </div>
        </div>

        {!supabaseUser ? (
          <div className="card" style={{ marginTop: 18, textAlign: "center" }}>
            <p style={{ margin: "0 0 12px", lineHeight: 1.8 }}>سجّلي الدخول لتبدئي لوحة أهدافك.</p>
            <button className="btn-primary" style={{ width: "100%" }} onClick={() => setScreen("auth")}>تسجيل الدخول</button>
          </div>
        ) : (
          <div style={{ marginTop: 18 }}>
            <GoalsTracker serial="" />
            {gifts.length > 0 && (
              <>
                <div style={{ fontWeight: 700, fontSize: 14, margin: "6px 2px 10px", color: "var(--muted-foreground)" }}>
                  لوحات هداياي
                </div>
                {gifts.map((g) => (
                  <div key={g.serial} style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 12, color: "var(--muted-foreground)", margin: "0 4px 4px" }} dir="ltr">{g.serial}</div>
                    <GoalsTracker serial={g.serial} collapsible />
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
      <div style={{ height: 90 }} />
    </div>
  );
}
