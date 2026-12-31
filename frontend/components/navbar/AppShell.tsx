"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import Navbar from "./Navbar";
import MobileNavbar from "./MobileNavbar";
import { useScanChrome } from "@/app/scan/_components/ScanChromeContext";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { cameraCaptureMode, navOverlay } = useScanChrome();
  const showNav =
    pathname !== "/" && pathname !== "/login" && pathname !== "/signup" && pathname !== "/onboarding";
  const navBlocked = navOverlay === "blur";

  useEffect(() => {
    if (!["/onboarding", "/dashboard", "/profile", "/recent-foods", "/scan", "/vitamin-breakdown", "/workshop"].includes(pathname)) return;
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) {
        window.location.replace("/login");
      }
    });
    return () => data.subscription.unsubscribe();
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      {showNav && <Navbar />}
      <main
        className={
          showNav
            ? "flex min-h-0 flex-1 flex-col overflow-y-auto pb-mobile-nav md:overflow-visible md:pb-0"
            : "flex min-h-0 flex-1 flex-col overflow-y-auto"
        }
      >
        {children}
      </main>
      {showNav && (
        <div
          className={`${
            navBlocked ? "pointer-events-none md:pointer-events-auto" : ""
          } ${cameraCaptureMode ? "hidden md:block" : ""}`}
          aria-hidden={navBlocked || cameraCaptureMode}
        >
          <MobileNavbar />
        </div>
      )}
    </div>
  );
}
