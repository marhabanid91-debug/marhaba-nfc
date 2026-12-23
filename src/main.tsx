import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { startAutoUpdate } from './lib/autoUpdate';

// روابط قصيرة للحجز: تحوّل مباشرة إلى واتساب (لا تعتمد على إعدادات الاستضافة)
const SHORT: Record<string, string> = {
  "/lamma": "مرحباً 👋 أنا مهتمة وأرغب بحجز مقعد في «لمّة أهداف ٢٠٢٧».\nالاسم:\nرقم الجوال:",
};
const shortKey = window.location.pathname.replace(/\/+$/, "").toLowerCase();
if (SHORT[shortKey]) {
  window.location.replace(`https://wa.me/966500816798?text=${encodeURIComponent(SHORT[shortKey])}`);
} else {
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
}

// تفعيل «تثبيت التطبيق» (خدمة مبسطة بدون تخزين مؤقت)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// تحديث تلقائي عند نشر نسخة جديدة
startAutoUpdate();
