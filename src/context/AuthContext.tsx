import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage, setAuthToken } from '../services/api';
import type { AuthUser, CareerRole, SkillCatalogItem, StudentProfile } from '../types';

interface SystemStatus {
  adminSetupRequired: boolean;
  databaseMode: 'mongodb' | 'demo';
  aiConfigured: boolean;
  emailConfigured?: boolean;
}

interface CatalogStats {
  careerRoleCount: number;
  skillCount: number;
  assessmentCount: number;
  resourceCount: number;
  questionCount: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: StudentProfile | null;
  careerRoles: CareerRole[];
  skillsCatalog: SkillCatalogItem[];
  catalogStats: CatalogStats;
  systemStatus: SystemStatus | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    collegeName?: string;
    graduationYear?: string;
    starterPreset?: boolean;
  }) => Promise<AuthUser>;
  startDemoStudent: () => Promise<AuthUser>;
  claimFirstAdmin: (payload: { fullName: string; email: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshSystemStatus: () => Promise<void>;
  setProfileState: (p: StudentProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [careerRoles, setCareerRoles] = useState<CareerRole[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<SkillCatalogItem[]>([]);
  const [catalogStats, setCatalogStats] = useState<CatalogStats>({
    careerRoleCount: 10,
    skillCount: 32,
    assessmentCount: 7,
    resourceCount: 39,
    questionCount: 41,
  });
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshCatalog = useCallback(async () => {
    try {
      const { data } = await api.get('/catalog');
      setCareerRoles(data.careerRoles || []);
      setSkillsCatalog(data.skills || []);
      if (data.stats) setCatalogStats(data.stats);
    } catch {
      // Non-fatal on initial load
    }
  }, []);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const { data } = await api.get('/system/status');
      setSystemStatus(data);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (data?.user) {
          setUser(data.user);
          setProfile(data.profile || null);
        }
      } catch {
        // Not signed in yet
      }
    };

    Promise.all([refreshCatalog(), refreshSystemStatus(), restoreSession()]).finally(() => {
      setIsLoading(false);
    });
  }, [refreshCatalog, refreshSystemStatus]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const { data } = await api.post('/auth/login', { email, password });
      setAuthToken(data.token);
      setUser(data.user);
      setProfile(data.profile || null);
      return data.user as AuthUser;
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  }, []);

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      collegeName?: string;
      graduationYear?: string;
      starterPreset?: boolean;
    }) => {
      try {
        const { data } = await api.post('/auth/register', payload);
        setAuthToken(data.token);
        setUser(data.user);
        setProfile(data.profile || null);
        return data.user as AuthUser;
      } catch (err) {
        throw new Error(extractErrorMessage(err));
      }
    },
    []
  );

  const startDemoStudent = useCallback(async () => {
    try {
      const { data } = await api.post('/auth/demo-student');
      setAuthToken(data.token);
      setUser(data.user);
      setProfile(data.profile || null);
      return data.user as AuthUser;
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  }, []);

  const claimFirstAdmin = useCallback(
    async (payload: { fullName: string; email: string; password: string }) => {
      try {
        const { data } = await api.post('/auth/claim-admin', payload);
        setAuthToken(data.token);
        setUser(data.user);
        setProfile(null);
        await refreshSystemStatus();
        return data.user as AuthUser;
      } catch (err) {
        throw new Error(extractErrorMessage(err));
      }
    },
    [refreshSystemStatus]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await api.get('/profile');
    setProfile(data.profile);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        careerRoles,
        skillsCatalog,
        catalogStats,
        systemStatus,
        isLoading,
        login,
        register,
        startDemoStudent,
        claimFirstAdmin,
        logout,
        refreshProfile,
        refreshCatalog,
        refreshSystemStatus,
        setProfileState: setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
