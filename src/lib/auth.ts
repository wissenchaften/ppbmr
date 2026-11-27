import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";

export type AuthState = {
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isMember: boolean;
  refresh: () => Promise<void>;
};

export const AuthContext = createContext<AuthState>({
  session: null,
  loading: true,
  isAdmin: false,
  isMember: false,
  refresh: async () => {},
});

export const useAuth = () => useContext(AuthContext);
