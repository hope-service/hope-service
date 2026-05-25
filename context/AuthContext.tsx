import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

export type UserRole = "pdg" | "dg" | "manager" | "drhm";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  titre: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => false,
  logout: async () => {},
});

const DEMO_USERS: (User & { password: string })[] = [
  {
    id: "1",
    name: "Jean-Pierre Mbuyi",
    email: "pdg@hopeservice.com",
    password: "pdg123",
    role: "pdg",
    titre: "Président Directeur Général",
  },
  {
    id: "2",
    name: "Cécile Nzuzi",
    email: "dg@hopeservice.com",
    password: "dg123",
    role: "dg",
    titre: "Directeur Général",
  },
  {
    id: "3",
    name: "Patrick Luzolo",
    email: "manager@hopeservice.com",
    password: "manager123",
    role: "manager",
    titre: "Manager Opérationnel",
  },
  {
    id: "4",
    name: "Marie Kyungu",
    email: "drhm@hopeservice.com",
    password: "drhm123",
    role: "drhm",
    titre: "Directeur RH & Matériels",
  },
];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, []);

  async function loadUser() {
    try {
      const stored = await AsyncStorage.getItem("@hope_user");
      if (stored) setUser(JSON.parse(stored));
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  async function login(email: string, password: string): Promise<boolean> {
    const found = DEMO_USERS.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );
    if (!found) return false;
    const { password: _pw, ...userData } = found;
    await AsyncStorage.setItem("@hope_user", JSON.stringify(userData));
    setUser(userData);
    return true;
  }

  async function logout() {
    await AsyncStorage.removeItem("@hope_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

// Permission helpers
export function canEditFinance(role: UserRole | undefined) {
  return role === "pdg";
}
export function needsFinanceApproval(role: UserRole | undefined) {
  return role === "dg";
}
export function canEditHRMaterials(role: UserRole | undefined) {
  return role === "pdg" || role === "dg" || role === "manager";
}
export function needsHRApproval(role: UserRole | undefined) {
  return role === "drhm";
}
export function canSeeFinanceTab(role: UserRole | undefined) {
  return role === "pdg" || role === "dg";
}
export function canSeeClientsTab(role: UserRole | undefined) {
  return role === "pdg" || role === "dg";
}
export function canApprovePDG(role: UserRole | undefined) {
  return role === "pdg";
}
export function canApproveManager(role: UserRole | undefined) {
  return role === "manager";
}
