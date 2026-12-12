const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function fetchTeams() {
  const res = await fetch(`${API_URL}/api/teams`);
  if (!res.ok) throw new Error("Could not load teams");
  return res.json();
}

export async function fetchTeam(id) {
  const res = await fetch(`${API_URL}/api/teams/${id}`);
  if (!res.ok) throw new Error("Could not load team");
  return res.json();
}
