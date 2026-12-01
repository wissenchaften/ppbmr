import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthContext } from "@/lib/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const lastLoadedUidRef = useRef<string | null | undefined>(undefined);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecovery(false);
  }, []);

  const loadRoles = useCallback(async (s: Session | null, force = false) => {
    const uid = s?.user.id ?? null;
    if (!force && lastLoadedUidRef.current === uid) {
      return;
    }

    if (!s || !uid) {
      lastLoadedUidRef.current = uid;
      setIsAdmin(false);
      setIsMember(false);
      return;
    }

    try {
      const [{ data: roles, error: rolesError }, { data: owned, error: ownedError }] =
        await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", uid),
          supabase.from("workshops").select("id").eq("owner_id", uid).limit(1),
        ]);

      if (rolesError || ownedError) {
        return;
      }

      lastLoadedUidRef.current = uid;
      const r = (roles ?? []).map((x) => x.role);
      setIsAdmin(r.includes("admin"));
      setIsMember(r.includes("admin") || r.includes("member") || (owned?.length ?? 0) > 0);
    } catch {
      // Biarkan lastLoadedUidRef tetap unset agar event auth berikutnya bisa mencoba ulang.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      } else if (event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setPasswordRecovery(false);
      }
      setSession(nextSession);
      setTimeout(() => {
        if (active) void loadRoles(nextSession);
      }, 0);
    });

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        setSession(data.session);
        await loadRoles(data.session);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
      })
      .finally(() => {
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
    <AuthContext.Provider
      value={{
        session,
        loading,
        isAdmin,
        isMember,
        passwordRecovery,
        clearPasswordRecovery,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
