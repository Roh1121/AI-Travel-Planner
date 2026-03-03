/**
 * Protected Route Wrapper
 *
 * Wraps any route that requires authentication. While the auth state
 * is loading it shows a centered spinner; once resolved, it either
 * renders the child route or redirects to /login.
 */

import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { ReactNode } from "react";

interface ProtectedRouteProps {
  children: ReactNode;
}

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { currentUser, loading } = useAuth();

  // Show a loading indicator while Firebase checks the auth state
  if (loading) {
    return (
      <div className="page-center">
        <div className="spinner" />
      </div>
    );
  }

  // If no authenticated user, redirect to login
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
