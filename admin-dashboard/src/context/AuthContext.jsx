// src/context/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../services/api.js";
import ThemeContext from "./ThemeContext.jsx";
import { applyAdminAppearance } from "../utils/adminAppearance.js";

const AuthContext = createContext();

export { AuthContext };

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));
  const { setMode } = useContext(ThemeContext);

  const applyProfile = useCallback((profile) => {
    setUser(profile);
    if (profile?.preferences?.theme) setMode(profile.preferences.theme);
    if (profile?.preferences?.appearance) applyAdminAppearance(profile.preferences.appearance);
  }, [setMode]);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    API.get("/admin/profile")
      .then(({ data }) => {
        if (active && data.profile) applyProfile(data.profile);
      })
      .catch((error) => {
        if (!active) return;
        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem("token");
        }
        console.error("Unable to restore administrator session:", error);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyProfile]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await API.post("/admin/login", {
        username: email,
        password,
      });

      if (res.status === 200 && res.data) {
        const userData = res.data.user || {
          _id: res.data.id,
          name: res.data.username || "Admin",
          email: res.data.username,
        };
        if (userData.preferences?.defaultLandingPage === "/" && res.data.defaultLandingPage) {
          userData.preferences = {
            ...userData.preferences,
            defaultLandingPage: res.data.defaultLandingPage,
          };
        }
        if (res.data.token) {
          localStorage.setItem("token", res.data.token);
        }
        applyProfile({ ...userData, token: res.data.token });
        toast.success("✅ Login successful");
        return { ...userData, token: res.data.token };
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (err) {
      console.error("❌ Login error:", err);
      
      let errorMessage = "Login failed. Please check your credentials.";
      
      if (err.response) {
        // Server responded with error status
        errorMessage = err.response.data?.message || 
                       `Server error: ${err.response.status}`;
      } else if (err.request) {
        // Request was made but no response received
        errorMessage = "Cannot connect to server. Please check if the backend is running.";
      } else {
        // Something else happened
        errorMessage = err.message || "An unexpected error occurred";
      }
      
      toast.error(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("token");
  };

  const updateUser = useCallback((updates) => {
    setUser((current) => current ? { ...current, ...updates } : current);
  }, []);

  const updateToken = useCallback((token) => {
    if (!token) return;
    localStorage.setItem("token", token);
    setUser((current) => current ? { ...current, token } : current);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, updateUser, updateToken }}>
      {children}
    </AuthContext.Provider>
  );
}

AuthProvider.displayName = "AuthProvider";

export { AuthProvider };
