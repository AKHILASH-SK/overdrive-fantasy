import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function App() {
  const [status, setStatus] = useState("checking...");

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((res) => res.json())
      .then((data) => setStatus(data.status))
      .catch(() => setStatus("unreachable"));
  }, []);

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div className="card fade-in" style={{ textAlign: "center" }}>
        <h1 style={{ color: "var(--color-accent)" }}>OverDrive Fantasy</h1>
        <p>
          Server status: <strong>{status}</strong>
        </p>
      </div>
    </div>
  );
}

export default App;
