"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    } else {
      setReady(true);
    }
  }, [router]);

  if (!ready) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <h1 className="font-bold text-lg">Project Tracker</h1>
        <WorkspaceSwitcher />
        <button
          onClick={async () => {
            await fetch("/api/v1/auth/logout", { method: "POST" });
            localStorage.removeItem("access_token");
            router.push("/login");
          }}
          className="text-sm text-gray-600 hover:text-gray-900"
        >
          Logout
        </button>
      </header>
      <main className="p-4">{children}</main>
    </div>
  );
}
