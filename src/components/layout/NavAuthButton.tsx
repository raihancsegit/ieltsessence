"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LogIn, LogOut, User } from "lucide-react";

interface AuthUserInfo {
  name: string;
  role: string;
}

export default function NavAuthButton({
  compact = false,
  variant = "light",
}: {
  compact?: boolean;
  variant?: "light" | "topbar";
}) {
  const router = useRouter();
  const [userInfo, setUserInfo] = useState<AuthUserInfo | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      const sb = createClient();

      const loadUser = async () => {
        try {
          const {
            data: { user },
          } = await sb.auth.getUser();
          if (!active) return;

          if (!user) {
            setUserInfo(null);
            setChecked(true);
            return;
          }

          const { data: profile } = await sb
            .from("profiles")
            .select("full_name, role")
            .eq("id", user.id)
            .single();

          if (!active) return;
          const displayName =
            profile?.full_name ||
            (user.user_metadata?.full_name as string | undefined) ||
            user.email?.split("@")[0] ||
            "Account";
          setUserInfo({
            name: displayName,
            role: profile?.role || "student",
          });
        } catch {
          if (active) setUserInfo(null);
        } finally {
          if (active) setChecked(true);
        }
      };

      loadUser();

      const {
        data: { subscription },
      } = sb.auth.onAuthStateChange(() => {
        loadUser();
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    } catch {
      setChecked(true);
      return undefined;
    }
  }, []);

  const handleSignOut = async () => {
    try {
      const sb = createClient();
      await sb.auth.signOut();
      setUserInfo(null);
      router.push("/");
      router.refresh();
    } catch {
      // ignore
    }
  };

  const dashboardHref =
    userInfo?.role === "admin"
      ? "/admin"
      : userInfo?.role === "instructor"
      ? "/instructor"
      : "/dashboard";

  if (!checked || !userInfo) {
    return (
      <Link
        href="/login"
        className={
          variant === "topbar"
            ? "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11.5px] font-extrabold transition-all shrink-0 shadow-sm"
            : "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors shrink-0 shadow-xs"
        }
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>{compact ? "Login" : "Login / Sign Up"}</span>
      </Link>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <Link
        href={dashboardHref}
        className={
          variant === "topbar"
            ? "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11.5px] font-bold transition-colors max-w-[170px]"
            : "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors max-w-[160px]"
        }
        title={`Open ${userInfo.role} dashboard`}
      >
        <User className="w-3.5 h-3.5 shrink-0 text-amber-300" />
        <span className="truncate">{userInfo.name}</span>
      </Link>
      {!compact && (
        <button
          type="button"
          onClick={handleSignOut}
          className={
            variant === "topbar"
              ? "p-1.5 rounded-full bg-white/10 hover:bg-rose-600 border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
              : "p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
          }
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
