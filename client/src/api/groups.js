const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}/api/groups${path}`, {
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

export const createGroup = (name) => request("/", { method: "POST", body: { name } });

export const joinGroup = (code) => request("/join", { method: "POST", body: { code } });

export const addBot = (groupId) => request(`/${groupId}/bots`, { method: "POST" });

export const fetchMyGroups = () => request("/mine");

export const fetchGroup = (groupId) => request(`/${groupId}`);

export const fetchStandings = (groupId) => request(`/${groupId}/standings`);

export const fetchPlayoffs = (groupId) => request(`/${groupId}/playoffs`);

export const startPlayoffs = (groupId) =>
  request(`/${groupId}/playoffs`, { method: "POST" });

export const startLeague = (groupId) => request(`/${groupId}/start`, { method: "POST" });
