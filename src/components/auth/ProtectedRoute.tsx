import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 rounded-xl bg-zinc-950 flex items-center justify-center text-white animate-pulse mb-3">
          <Zap className="w-5 h-5 fill-white" />
        </div>
        <p className="text-xs font-medium text-zinc-500 font-mono">
          Authenticating AirOTA session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : null;
};
