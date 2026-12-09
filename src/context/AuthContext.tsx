import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import type { UserProfile } from '@shared/types';
import { auth, isFirebaseConfigured } from '../config/firebase';

const SANDBOX_USER_STORAGE_KEY = 'airota_sandbox_user_v2';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isSandboxMode: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readSandboxUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SANDBOX_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed?.uid ? parsed : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isSandboxMode = !isFirebaseConfigured || !auth;

  const [user, setUser] = useState<UserProfile | null>(() =>
    isSandboxMode ? readSandboxUser() : null
  );
  const [loading, setLoading] = useState<boolean>(!isSandboxMode);

  useEffect(() => {
    if (isSandboxMode || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName:
            firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Developer',
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isSandboxMode]);

  const loginWithEmail = async (email: string, pass: string): Promise<void> => {
    const cleanEmail = email.trim();
    if (isSandboxMode || !auth) {
      const profile: UserProfile = {
        uid: `sandbox_${cleanEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        email: cleanEmail,
        displayName: cleanEmail.split('@')[0] || 'Developer',
      };
      localStorage.setItem(SANDBOX_USER_STORAGE_KEY, JSON.stringify(profile));
      setUser(profile);
      return;
    }

    const credential = await signInWithEmailAndPassword(auth, cleanEmail, pass);
    setUser({
      uid: credential.user.uid,
      email: credential.user.email,
      displayName:
        credential.user.displayName || credential.user.email?.split('@')[0] || 'Developer',
    });
  };

  const signupWithEmail = async (email: string, pass: string): Promise<void> => {
    const cleanEmail = email.trim();
    if (isSandboxMode || !auth) {
      const profile: UserProfile = {
        uid: `sandbox_${cleanEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        email: cleanEmail,
        displayName: cleanEmail.split('@')[0] || 'Developer',
      };
      localStorage.setItem(SANDBOX_USER_STORAGE_KEY, JSON.stringify(profile));
      setUser(profile);
      return;
    }

    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
    setUser({
      uid: credential.user.uid,
      email: credential.user.email,
      displayName:
        credential.user.displayName || credential.user.email?.split('@')[0] || 'Developer',
    });
  };

  const loginWithGoogle = async (): Promise<void> => {
    if (isSandboxMode || !auth) {
      throw new Error('Google Sign-In requires Firebase configuration in .env.');
    }

    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(auth, provider);
    setUser({
      uid: credential.user.uid,
      email: credential.user.email,
      displayName: credential.user.displayName || credential.user.email?.split('@')[0] || 'Developer',
    });
  };

  const logout = async (): Promise<void> => {
    if (!isSandboxMode && auth) {
      await firebaseSignOut(auth);
    } else {
      localStorage.removeItem(SANDBOX_USER_STORAGE_KEY);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSandboxMode,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
