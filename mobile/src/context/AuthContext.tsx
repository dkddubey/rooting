import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { mobileApi } from '../services/api';

const TOKEN_KEY = 'rootsconnect_token';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; name: string; bio?: string; gender?: string; birthYear?: number }) => Promise<void>;
  updateProfile: (data: {
    name?: string;
    bio?: string;
    originPlaces?: string[];
    fatherId?: string | null;
    motherId?: string | null;
    spouseId?: string | null;
  }) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (token) {
          const me = await mobileApi.getMe();
          setUser(me);
        }
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await mobileApi.login(email, password);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setUser(res.user);
  };

  const register = async (data: { email: string; password: string; name: string; bio?: string; gender?: string; birthYear?: number }) => {
    const res = await mobileApi.register(data);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setUser(res.user);
  };

  const updateProfile = async (data: {
    name?: string;
    bio?: string;
    originPlaces?: string[];
    fatherId?: string | null;
    motherId?: string | null;
    spouseId?: string | null;
  }) => {
    const updated = await mobileApi.updateProfile(data);
    setUser(updated);
  };

  const refreshUser = async () => {
    const me = await mobileApi.getMe();
    setUser(me);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
