import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
  const userString = localStorage.getItem('user');
  
  console.log("Bouncer checking user:", userString); // Debugging tool

  if (!userString) {
    console.log("Bouncer: No user found, redirecting to /auth");
    return <Navigate to="/auth" replace />;
  }

  return children;
};

export default ProtectedRoute;