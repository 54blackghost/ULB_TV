import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, refreshAccess, tokens } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  // "loading" tant que la session enregistrée n'a pas été vérifiée.
  const [status, setStatus] = useState(tokens.refresh ? "loading" : "anonymous");

  const loadUser = useCallback(async () => {
    const { data } = await api.get("/auth/me/");
    setUser(data);
    setStatus("authenticated");
    return data;
  }, []);

  const forget = useCallback(() => {
    tokens.clear();
    setUser(null);
    setStatus("anonymous");
    // Les contenus déjà chargés contenaient peut-être des données personnelles.
    queryClient.removeQueries();
  }, [queryClient]);

  useEffect(() => {
    tokens.onSessionLost(forget);
    if (!tokens.refresh) return;
    refreshAccess()
      .then(loadUser)
      .catch(forget);
  }, [forget, loadUser]);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post("/auth/token/", { email, password });
      tokens.set(data);
      queryClient.removeQueries();
      return loadUser();
    },
    [loadUser, queryClient],
  );

  const logout = useCallback(async () => {
    const refresh = tokens.refresh;
    try {
      if (refresh) await api.post("/auth/logout/", { refresh });
    } finally {
      forget();
    }
  }, [forget]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated",
      can: (capability) => Boolean(user?.capabilities.includes(capability)),
      login,
      logout,
      reloadUser: loadUser,
    }),
    [user, status, login, logout, loadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return context;
}
