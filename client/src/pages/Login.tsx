import { SignIn, SignUp, useUser } from "@clerk/react";
import { Navigate } from "react-router-dom";
import Loader from "../components/Loader";

const Login = ({ mode }: { mode: "login" | "register" }) => {
  const isRegistered = mode === "register";

  const { isLoaded, isSignedIn } = useUser();

  if (!isLoaded) {
    return <Loader />;
  }

  if (isSignedIn) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div
      className="min-h-screen w-full bg-[url('/login_bg.png')] bg-cover bg-center bg-no-repeat
       text-slate-800 p-4 md:p-6 lg:p-8 flex items-center justify-center font-sans"
    >
      <div className="w-full flex justify-center py-2">
        {isRegistered ? (
          <SignUp routing="path" path="/register" signInUrl="/login" fallbackRedirectUrl="/dashboard" />
        ) : (
          <SignIn routing="path" path="/login" signUpUrl="/register" fallbackRedirectUrl="/dashboard" />
        )}
      </div>
    </div>
  )
}

export default Login