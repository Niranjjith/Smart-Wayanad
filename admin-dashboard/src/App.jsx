import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import AIMLFeatures from "./pages/AIMLFeatures.jsx";
import Analytics from "./pages/Analytics.jsx";
import BusRoutes from "./pages/BusRoutes.jsx";
import Chatbot from "./pages/Chatbot.jsx";
import Climate from "./pages/Climate.jsx";
import CommunityServices from "./pages/CommunityServices.jsx";
import Cortex from "./pages/Cortex.jsx";
import CortexStudio from "./pages/CortexStudio.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import HelpAlerts from "./pages/HelpAlerts.jsx";
import Login from "./pages/Login.jsx";
import Profile from "./pages/Profile.jsx";
import SendAlert from "./pages/SendAlert.jsx";
import SOSRequests from "./pages/SOSRequests.jsx";
import Settings from "./pages/Settings.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ResponsiveLayoutProvider } from "./context/ResponsiveLayoutContext.jsx";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";

function App() {
  return (
    <BrowserRouter>
      <ResponsiveLayoutProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/alerts"
              element={
                <ProtectedRoute>
                  <HelpAlerts />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sos/*"
              element={
                <ProtectedRoute>
                  <SOSRequests />
                </ProtectedRoute>
              }
            />
            <Route
              path="/send-alert"
              element={
                <ProtectedRoute>
                  <SendAlert />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bus"
              element={
                <ProtectedRoute>
                  <BusRoutes />
                </ProtectedRoute>
              }
            />
            <Route
              path="/climate"
              element={
                <ProtectedRoute>
                  <Climate />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chatbot"
              element={
                <ProtectedRoute>
                  <Chatbot />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-ml"
              element={
                <ProtectedRoute>
                  <AIMLFeatures />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/community"
              element={
                <ProtectedRoute>
                  <CommunityServices />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cortex-studio"
              element={
                <ProtectedRoute>
                  <CortexStudio />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cortex"
              element={
                <ProtectedRoute>
                  <Cortex />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </AuthProvider>
      </ResponsiveLayoutProvider>
    </BrowserRouter>
  );
}

export default App;
