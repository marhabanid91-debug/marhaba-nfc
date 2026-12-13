import { useEffect, useRef, useState } from "react";

// مسودات النماذج: تُحفظ تلقائياً أثناء الكتابة وتُستعاد عند العودة للشاشة
// (حتى لو أُعيد تحميل الصفحة أو أُغلق المتصفح) إلى أن يضغط المستخدم «حفظ».
const PREFIX = "mh_draft:";
const MAX_AGE = 7 * 24 * 3600 * 1000; // أسبوع

function readDraft<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const o = JSON.parse(raw) as { t: number; v: T };
    if (!o || Date.now() - o.t > MAX_AGE) { localStorage.removeItem(PREFIX + key); return undefined; }
    return o.v;
  } catch { return undefined; }
}

export function clearDraft(key: string) {
  try { localStorage.removeItem(PREFIX + key); } catch {}
}

/** مثل useState، لكن القيمة تُحفظ كمسودة ما دامت تختلف عن القيمة المحفوظة فعلياً (init). */
export function useDraftState<T>(key: string, init: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const d = readDraft<T>(key);
    return d === undefined ? init : d;
  });
  const initRef = useRef(init);
  initRef.current = init;

  useEffect(() => {
    try {
      if (JSON.stringify(value) === JSON.stringify(initRef.current)) {
        localStorage.removeItem(PREFIX + key); // لا فرق عن المحفوظ: لا حاجة لمسودة
      } else {
        localStorage.setItem(PREFIX + key, JSON.stringify({ t: Date.now(), v: value }));
      }
    } catch {}
  }, [value, key]);

  return [value, setValue];
}
