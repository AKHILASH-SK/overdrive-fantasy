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

export const fetchFantasyPool = (groupId, fixtureId) =>
  request(`/${groupId}/fixtures/${fixtureId}/fantasy-pick`);

export const saveFantasyPick = (groupId, fixtureId, pick) =>
  request(`/${groupId}/fixtures/${fixtureId}/fantasy-pick`, {
    method: "POST",
    body: pick,
  });
