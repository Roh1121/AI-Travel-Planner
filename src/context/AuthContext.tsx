/**
 * Authentication Context
 *
 * Provides the current Firebase user (or null) to the entire component
 * tree via React Context. The auth state is kept in sync using
 * Firebase's `onAuthStateChanged` listener, which fires on sign-in,
 * sign-out, and token refresh.
 *
 * A `loading` flag is exposed so consumers can show a spinner while
 * the initial auth check is in progress (prevents flash of wrong UI).
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../services/firebase";

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  loading: true,
});

/**
 * Custom hook for consuming auth state.
 * Must be used inside an <AuthProvider>.
 */
export const useAuth = (): AuthContextType => {
  return useContext(AuthContext);
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Subscribe to auth state changes; returns an unsubscribe function
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    // Clean up the listener when the provider unmounts
    return unsubscribe;
  }, []);

  const value: AuthContextType = { currentUser, loading };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
