import { AppProvider, useApp } from "./context/AppContext";
import AuthScreen from "./components/AuthScreen";
import HomeScreen from "./components/HomeScreen";
import EmergencyScreen from "./components/EmergencyScreen";
import BusinessScreen from "./components/BusinessScreen";
import EventsScreen from "./components/EventsScreen";
import MyGoalsScreen from "./components/MyGoalsScreen";
import AccessoryScreen from "./components/AccessoryScreen";
import SettingsScreen from "./components/SettingsScreen";
import ReaderView from "./components/ReaderView";
import OfflineSettingsScreen from "./components/OfflineSettingsScreen";
import PrivacyPolicyScreen from "./components/PrivacyPolicyScreen";
import BottomNav from "./components/BottomNav";
import PasswordInputDemo from "./components/PasswordInputDemo";
import CardScanScreen from "./components/CardScanScreen";
import SerialGateScreen from "./components/SerialGateScreen";
import GiftView from "./components/GiftView";
import IdentityDetailScreen from "./components/IdentityDetailScreen";
import CompanyScreen from "./components/CompanyScreen";
import ChooseServiceScreen from "./components/ChooseServiceScreen";
import InstallPrompt from "./components/InstallPrompt";
import { useEffect, useRef } from "react";
import marhabaLogo from "./imports/marhaba-logo.png";

const appScreens = ["home", "identity-detail", "emergency", "business", "events", "accessory", "my-goals", "settings", "company"];

function LoadingScreen() {
  return (
    <div style={{
      height: "100%", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "var(--background)", gap: 20,
    }}>
      <img src={marhabaLogo} alt="مرحبا NFC" style={{ width: 80, height: "auto", opacity: 0.9 }} />
      <div style={{
        width: 36, height: 36, borderRadius: "50%",
        border: "3px solid rgba(201,168,76,0.2)",
        borderTopColor: "#c9a84c",
        animation: "spin 0.8s linear infinite",
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function AppShell() {
  const { screen, setScreen, dbLoading, initializing, identities, creatingId, activeIdentityId, setActiveIdentityId, setCreatingId } = useApp();

  const entered = useRef(false);
  // بعد إنشاء هوية جديدة (تُعاد تحميل الصفحة): ندخل خطوات الإنشاء مباشرة
  useEffect(() => {
    if (initializing || dbLoading || !creatingId) return;
    if (!identities.length) return;
    if (!identities.some((i) => i.id === creatingId)) { setCreatingId(null); return; }
    if (entered.current) return;
    entered.current = true;
    setActiveIdentityId(creatingId);
    setScreen("create-choose");
  }, [initializing, dbLoading, creatingId, identities]);

  // شاشات التعديل تحتاج هوية محددة
  useEffect(() => {
    if (initializing || dbLoading) return;
    if (["emergency", "business", "events", "identity-detail"].includes(screen) && !activeIdentityId && !creatingId) setScreen("home");
  }, [screen, activeIdentityId, creatingId, initializing, dbLoading]);
  const showNav = appScreens.includes(screen);

  if (initializing) {
    return <div className="app-shell"><LoadingScreen /></div>;
  }

  if (dbLoading && screen === "home") {
    return <div className="app-shell"><LoadingScreen /></div>;
  }

  return (
    <div className="app-shell">
      {screen === "auth" && <AuthScreen />}
      {screen === "home" && <HomeScreen />}
      {screen === "identity-detail" && <IdentityDetailScreen />}
      {screen === "emergency" && <EmergencyScreen />}
      {screen === "business" && <BusinessScreen />}
      {screen === "events" && <EventsScreen />}
      {screen === "accessory" && <AccessoryScreen />}
      {screen === "my-goals" && <MyGoalsScreen />}
      {screen === "settings" && <SettingsScreen />}
      {screen === "company" && <CompanyScreen />}
      {screen === "create-choose" && <ChooseServiceScreen />}
      {screen === "create-more" && <ChooseServiceScreen more />}
      {screen === "offline-settings" && <OfflineSettingsScreen />}
      {screen === "privacy-policy" && <PrivacyPolicyScreen />}
      {screen === "reader-emergency" && <ReaderView mode="emergency" />}
      {screen === "reader-business" && <ReaderView mode="business" />}
      {screen === "reader-events" && <ReaderView mode="events" />}
      {screen === "reader-gift" && <GiftView />}
      {screen === "password-demo" && <PasswordInputDemo />}
      {screen === "serial-gate" && <SerialGateScreen />}
      {screen === "card-scan" && <CardScanScreen />}
      {showNav && <BottomNav />}
      <InstallPrompt />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
