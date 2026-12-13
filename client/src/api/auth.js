const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}/api/auth${path}`, {
    method: options.method || "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

export const signup = (email, password) =>
  request("/signup", { method: "POST", body: { email, password } });

export const login = (email, password) =>
  request("/login", { method: "POST", body: { email, password } });

export const loginWithGoogle = (credential) =>
  request("/google", { method: "POST", body: { credential } });

export const fetchMe = () => request("/me");

export const claimDailyCoins = () => request("/coins/daily-claim", { method: "POST" });

export const claimBailout = () => request("/coins/bailout", { method: "POST" });

export const completeProfile = (username) =>
  request("/complete-profile", { method: "POST", body: { username } });

export const logout = () => request("/logout", { method: "POST" });
