import { useAuth } from "@clerk/react";
import { Navigate, Outlet, useLocation } from "react-router-dom"
import Loader from "./Loader";

const ProtectedRoute = () => {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();

  if (!isLoaded) {
    return <Loader text='Authenticating...' />
  }

  if (!isSignedIn) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

export default ProtectedRoute
