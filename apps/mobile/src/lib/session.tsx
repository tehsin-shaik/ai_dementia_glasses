import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEMO_PROFILES, getJson, type GlassesModule, type Language } from "./api";

type Session = {
  userId: number;
  setUserId: (id: number) => void;
  language: Language;
  setLanguage: (language: Language) => void;
  modules: GlassesModule[];
  moduleOn: (key: string) => boolean;
  reloadModules: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<number>(DEMO_PROFILES[0].id);
  const [language, setLanguage] = useState<Language>("en");
  const [modules, setModules] = useState<GlassesModule[]>([]);

  async function reloadModules() {
    try {
      setModules(await getJson<GlassesModule[]>("/api/modules", userId));
    } catch {
      setModules([]);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reloadModules();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const value = useMemo<Session>(
    () => ({
      userId,
      setUserId,
      language,
      setLanguage,
      modules,
      moduleOn: (key) => modules.length === 0 || modules.some((module) => module.key === key && module.enabled),
      reloadModules,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, language, modules],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
