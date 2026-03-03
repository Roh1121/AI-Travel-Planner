/**
 * Authentication Service
 *
 * Encapsulates all Firebase Auth operations so components never call
 * Firebase directly. This keeps auth logic in one place and makes
 * future changes (e.g. adding OAuth providers) straightforward.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  type UserCredential,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

/**
 * Register a new user with email & password.
 * After successful signup, a Firestore user document is automatically
 * created under `users/{uid}` matching the full UserProfile schema.
 */
export const signUp = async (
  email: string,
  password: string,
  name: string = ""
): Promise<UserCredential> => {
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  // Auto-create Firestore user document with full schema
  await setDoc(doc(db, "users", userCredential.user.uid), {
    name,
    email: userCredential.user.email,
    preferences: {
      budgetRange: "",
      travelStyle: "",
    },
    subscriptionTier: "free",
    createdAt: serverTimestamp(),
  });

  return userCredential;
};

/**
 * Sign in an existing user with email & password.
 */
export const logIn = async (
  email: string,
  password: string
): Promise<UserCredential> => {
  return signInWithEmailAndPassword(auth, email, password);
};

/**
 * Sign out the currently authenticated user.
 */
export const logOut = async (): Promise<void> => {
  return signOut(auth);
};
