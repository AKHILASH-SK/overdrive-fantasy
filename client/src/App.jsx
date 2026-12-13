import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import CompleteProfile from "./pages/CompleteProfile.jsx";
import Home from "./pages/Home.jsx";
import Teams from "./pages/Teams.jsx";
import TeamDetail from "./pages/TeamDetail.jsx";
import Groups from "./pages/Groups.jsx";
import GroupDetail from "./pages/GroupDetail.jsx";
import SquadSetup from "./pages/SquadSetup.jsx";
import Fixtures from "./pages/Fixtures.jsx";
import FixtureDetail from "./pages/FixtureDetail.jsx";
import FantasyPick from "./pages/FantasyPick.jsx";
import Standings from "./pages/Standings.jsx";
import Playoffs from "./pages/Playoffs.jsx";

function Gate({ children, require }) {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (require === "guest" && user && user.profileCompleted) {
    return <Navigate to="/" replace />;
  }
  if (require === "guest" && user && !user.profileCompleted) {
    return <Navigate to="/complete-profile" replace />;
  }
  if (require === "auth" && !user) {
    return <Navigate to="/auth" replace />;
  }
  if (require === "auth" && user && user.profileCompleted) {
    return <Navigate to="/" replace />;
  }
  if (require === "profile" && !user) {
    return <Navigate to="/auth" replace />;
  }
  if (require === "profile" && user && !user.profileCompleted) {
    return <Navigate to="/complete-profile" replace />;
  }

  return children;
}

function App() {
  return (
    <Routes>
      <Route
        path="/auth"
        element={
          <Gate require="guest">
            <AuthPage />
          </Gate>
        }
      />
      <Route
        path="/complete-profile"
        element={
          <Gate require="auth">
            <CompleteProfile />
          </Gate>
        }
      />
      <Route
        path="/"
        element={
          <Gate require="profile">
            <Home />
          </Gate>
        }
      />
      <Route
        path="/teams"
        element={
          <Gate require="profile">
            <Teams />
          </Gate>
        }
      />
      <Route
        path="/teams/:id"
        element={
          <Gate require="profile">
            <TeamDetail />
          </Gate>
        }
      />
      <Route
        path="/groups"
        element={
          <Gate require="profile">
            <Groups />
          </Gate>
        }
      />
      <Route
        path="/groups/:id"
        element={
          <Gate require="profile">
            <GroupDetail />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/squad"
        element={
          <Gate require="profile">
            <SquadSetup />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/fixtures"
        element={
          <Gate require="profile">
            <Fixtures />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/standings"
        element={
          <Gate require="profile">
            <Standings />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/playoffs"
        element={
          <Gate require="profile">
            <Playoffs />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/fixtures/:fixtureId"
        element={
          <Gate require="profile">
            <FixtureDetail />
          </Gate>
        }
      />
      <Route
        path="/groups/:id/fixtures/:fixtureId/fantasy"
        element={
          <Gate require="profile">
            <FantasyPick />
          </Gate>
        }
      />
      <Route
        path="*"
        element={
          <main className="page-shell">
            <div className="card">
              <h1>Page not found</h1>
              <p>The page you requested doesn't exist.</p>
              <Link to="/" className="back-link">Return home</Link>
            </div>
          </main>
        }
      />
    </Routes>
  );
}

export default App;
