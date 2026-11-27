import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { jwtDecode } from 'jwt-decode';
import API from '../services/api';
import { removeUserQuizDrafts } from './useQuizDrafts';

const AuthContext = createContext();
const SESSION_KEY = 'esurgalt.session';
const LEGACY_KEYS = ['user', 'token'];
const PROFILE_KEY = 'esurgalt.profile';
const TOKEN_KEY = 'esurgalt.session-token';
const profileStorage = Platform.OS === 'web' ? {
  get: async () => sessionStorage.getItem(PROFILE_KEY),
  set: async (value) => sessionStorage.setItem(PROFILE_KEY, value),
  remove: async () => sessionStorage.removeItem(PROFILE_KEY),
} : {
  get: () => AsyncStorage.getItem(PROFILE_KEY),
  set: (value) => AsyncStorage.setItem(PROFILE_KEY, value),
  remove: () => AsyncStorage.removeItem(PROFILE_KEY),
};
const tokenStorage = Platform.OS === 'web' ? {
  get: async () => sessionStorage.getItem(TOKEN_KEY),
  set: async (token) => sessionStorage.setItem(TOKEN_KEY, token),
  remove: async () => sessionStorage.removeItem(TOKEN_KEY),
} : {
  get: () => SecureStore.getItemAsync(TOKEN_KEY),
  set: (token) => SecureStore.setItemAsync(TOKEN_KEY, token),
  remove: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};

async function saveSession(user, token) {
  await profileStorage.set(JSON.stringify(user));
  await tokenStorage.set(token);
  await AsyncStorage.multiRemove([SESSION_KEY, ...LEGACY_KEYS]);
}

async function removeSession() {
  await Promise.all([tokenStorage.remove(), profileStorage.remove(), AsyncStorage.multiRemove([SESSION_KEY, ...LEGACY_KEYS])]);
}

const isLearnerRole = (role) => role === 'suragch' || role === 'Student';

const pickUser = (response, role) => {
  const data = response?.data ?? response;
  const profile = (role === 'Student' ? data?.student : data?.suragch) ?? data?.user ?? data;
  return profile?._id || profile?.id ? { ...profile, role } : null;
};

function readClaims(token) {
  if (!token) return null;
  try {
    const claims = jwtDecode(token);
    const id = claims.id || claims._id || claims.sub;
    return id && (claims.exp == null || claims.exp * 1000 > Date.now()) ? { ...claims, id } : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionRef = useRef(null);
  const writes = useRef(Promise.resolve());

  const queueWrite = (operation) => {
    const write = writes.current.then(operation);
    writes.current = write.catch(() => {});
    return write;
  };

  const publish = (next) => {
    sessionRef.current = next;
    setSession(next);
  };

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const [protectedToken, profileJson, stored] = await Promise.all([
          tokenStorage.get(), profileStorage.get(), AsyncStorage.getItem(SESSION_KEY),
        ]);
        let saved;
        if (protectedToken && profileJson) {
          saved = { token: protectedToken, user: JSON.parse(profileJson) };
        } else if (stored) {
          saved = JSON.parse(stored);
        } else {
          const entries = Object.fromEntries(await AsyncStorage.multiGet(LEGACY_KEYS));
          saved = { user: JSON.parse(entries.user || 'null'), token: entries.token };
        }

        const claims = readClaims(saved?.token);
        const role = claims?.role || saved?.user?.role || 'suragch';
        const profile = isLearnerRole(role) ? pickUser(saved?.user, role) : null;
        if (claims && profile && String(claims.id) === String(profile._id || profile.id)) {
          if (!protectedToken || !profileJson) await saveSession(profile, saved.token);
          if (active) publish({ user: profile, token: saved.token });
        } else {
          await removeSession();
        }
      } catch {
        // If storage is unavailable, the user can still open the sign-in form.
      } finally {
        if (active) setLoading(false);
      }
    }
    restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const token = session?.token;
    const expiresAt = readClaims(token)?.exp * 1000;
    if (!token || !Number.isFinite(expiresAt)) return;
    let timeout;
    const check = () => {
      clearTimeout(timeout);
      const remaining = expiresAt - Date.now();
      if (remaining > 0) {
        timeout = setTimeout(check, Math.min(remaining, 2_147_483_647));
      } else {
        queueWrite(async () => {
          if (sessionRef.current?.token !== token) return;
          publish(null);
          await removeSession();
        }).catch(() => {});
      }
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => { clearTimeout(timeout); subscription.remove(); };
  }, [session?.token]);

  const login = async (identifier, password, role = 'suragch') => {
    if (!isLearnerRole(role)) throw new Error('Нэвтрэх төрлөө сонгоно уу.');
    const response = await API.login(identifier, password, role);
    const token = response?.token || response?.accessToken || response?.data?.token || response?.data?.accessToken;
    const claims = readClaims(token);
    if (!claims) throw new Error('Нэвтрэх мэдээлэл хүчингүй байна.');
    if (claims.role && claims.role !== role) throw new Error('Бүртгэлдээ тохирох нэвтрэх төрлийг сонгоно уу.');

    const user = pickUser(await API.getStudentById(claims.id, token, role), role);
    if (!user || String(user._id || user.id) !== String(claims.id)) {
      throw new Error('Хэрэглэгчийн мэдээлэл олдсонгүй.');
    }

    await queueWrite(async () => {
      const profile = { ...user, name: user.name || claims.name };
      await saveSession(profile, token);
      publish({ user: profile, token });
    });
  };

  const logout = async () => {
    await queueWrite(async () => {
      const user = sessionRef.current?.user;
      publish(null);
      await Promise.all([removeSession(), removeUserQuizDrafts(user?._id || user?.id)]);
    });
  };

  const updateUser = (changes) => {
    const token = session?.token;
    return queueWrite(async () => {
      const current = sessionRef.current;
      if (!token || current?.token !== token) return;
      const next = { ...current, user: { ...current.user, ...changes, role: current.user.role } };
      await profileStorage.set(JSON.stringify(next.user));
      if (sessionRef.current === current) publish(next);
    });
  };

  const refreshUser = async () => {
    if (!session) throw new Error('Дахин нэвтэрнэ үү.');
    const id = session.user._id || session.user.id;
    const role = session.user.role;
    const freshUser = pickUser(await API.getStudentById(id, session.token, role), role);
    if (!freshUser || String(freshUser._id || freshUser.id) !== String(id)) throw new Error('Хэрэглэгчийн мэдээлэл олдсонгүй.');
    await updateUser(freshUser);
    return freshUser;
  };

  return (
    <AuthContext.Provider value={{
      user: session?.user,
      token: session?.token,
      loading,
      isAuthenticated: Boolean(session),
      login,
      logout,
      register: API.register,
      updateUser,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
