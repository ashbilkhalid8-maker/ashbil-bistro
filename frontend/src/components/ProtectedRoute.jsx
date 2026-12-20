

import { Navigate } from 'react-router-dom'

function ProtectedRoute({ user, authLoading, requiredRole, children }) {

  // Wait until we know who is logged in
  if (authLoading) {
    return <p>Checking your account...</p>
  }

  // Nobody is logged in
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Customer trying to access admin page
  if (requiredRole === 'admin' && !user.is_admin) {
    return <Navigate to="/my-orders" replace />
  }

  // Admin trying to access customer page
  if (requiredRole === 'customer' && user.is_admin) {
    return <Navigate to="/admin" replace />
  }

  // User has permission
  return children
}

export default ProtectedRoute

