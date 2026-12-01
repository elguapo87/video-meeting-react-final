import { Toaster } from "react-hot-toast"
import { Navigate, Route, Routes } from "react-router-dom"
import Dashboard from "./pages/Dashboard"
import Sessions from "./pages/Sessions"
import Login from "./pages/Login"
import ProtectedRoute from "./components/ProtectedRoute"
import ProtectedLayout from "./components/ProtectedLayout"
import MeetingRoom from "./pages/MeetingRoom"

const App = () => {
  return (
    <>
      <Toaster />
      <Routes>
        {/* Public routes */}
        <Route path="/login/*" element={<Login mode="login" />} />
        <Route path="/register/*" element={<Login mode="register" />} />

        {/* Private rotues */}
        <Route element={<ProtectedRoute />}>
          <Route element={<ProtectedLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/sessions" element={<Sessions />} />
          </Route>
          <Route path="/meeting/:meetingId" element={<MeetingRoom />} />
        </Route>

        {/* Other routes */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  )
}

export default App
