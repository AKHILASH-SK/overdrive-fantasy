import { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authApi
      .fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function signup(email, password) {
    const data = await authApi.signup(email, password);
    setUser(data);
    return data;
  }

  async function login(email, password) {
    const data = await authApi.login(email, password);
    setUser(data);
    return data;
  }

  async function loginWithGoogle(credential) {
    const data = await authApi.loginWithGoogle(credential);
    setUser(data);
    return data;
  }

  async function completeProfile(username) {
    const data = await authApi.completeProfile(username);
    setUser(data);
    return data;
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
  }

  async function refreshUser() {
    const data = await authApi.fetchMe();
    setUser(data);
    return data;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signup,
        login,
        loginWithGoogle,
        completeProfile,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
