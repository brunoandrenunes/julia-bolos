import { Suspense } from "react";
import selo from "@/components/marca/selo.webp";
import { Navigation, PhoneBar } from "@/components/navigation";
import { SessionGuard } from "@/components/session-guard";
import { ThemeSwitch } from "@/components/theme-switch";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src={selo.src} width={150} height={149} alt="Julia Ronsoni Bolos" />
        </div>
        <Suspense fallback={<nav className="nav" />}>
          <Navigation />
        </Suspense>
        <div className="sidebar-footer">
          <ThemeSwitch />
          <SessionGuard />
        </div>
      </aside>
      <main className="main">
        <div className="content">{children}</div>
      </main>
      <Suspense fallback={null}>
        <PhoneBar />
      </Suspense>
    </div>
  );
}
