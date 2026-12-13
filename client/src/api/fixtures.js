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

export const generateFixtures = (groupId, legs) =>
  request(`/${groupId}/fixtures`, { method: "POST", body: { legs } });

export const fetchFixtures = (groupId) => request(`/${groupId}/fixtures`);

export const fetchFixture = (groupId, fixtureId) =>
  request(`/${groupId}/fixtures/${fixtureId}`);

export const playFixture = (groupId, fixtureId) =>
  request(`/${groupId}/fixtures/${fixtureId}/play`, { method: "POST" });

export const acceptCoinContest = (groupId, fixtureId, stake) =>
  request(`/${groupId}/fixtures/${fixtureId}/coin-contest`, {
    method: "POST",
    body: { stake },
  });
