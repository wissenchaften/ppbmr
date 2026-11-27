import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthContext } from "@/lib/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const lastLoadedUidRef = useRef<string | null | undefined>(undefined);

  const loadRoles = useCallback(async (s: Session | null, force = false) => {
    const uid = s?.user.id ?? null;
    if (!force && lastLoadedUidRef.current === uid) {
      return;
    }
    lastLoadedUidRef.current = uid;

    if (!s || !uid) {
      setIsAdmin(false);
      setIsMember(false);
      return;
    }

    const [{ data: roles }, { data: owned }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("workshops").select("id").eq("owner_id", uid).limit(1),
    ]);
    const r = (roles ?? []).map((x) => x.role);
    setIsAdmin(r.includes("admin"));
    setIsMember(r.includes("admin") || r.includes("member") || (owned?.length ?? 0) > 0);
  }, []);

  useEffect(() => {
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setTimeout(() => {
        if (active) void loadRoles(nextSession);
      }, 0);
    });

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadRoles(data.session);
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadRoles]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadRoles(data.session, true);
  }, [loadRoles]);

  return (
    <AuthContext.Provider value={{ session, loading, isAdmin, isMember, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
