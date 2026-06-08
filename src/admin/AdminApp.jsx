import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import LoginPage from "./LoginPage.jsx";
import SubsidiariesPage from "./SubsidiariesPage.jsx";
import PeoplePage from "./PeoplePage.jsx";

const NAV = [
  { key: "subsidiaries", label: "Filiales" },
  { key: "people",       label: "Personnes" },
];

export default function AdminApp() {
  const [session, setSession] = useState(undefined); // undefined = en cours de vérification
  const [page, setPage] = useState("subsidiaries");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  // Chargement initial
  if (session === undefined) {
    return (
      <div style={s.loading}>Vérification de la session…</div>
    );
  }

  // Non connecté
  if (!session) {
    return <LoginPage />;
  }

  // Connecté
  return (
    <div style={s.shell}>
      <aside style={s.sidebar}>
        <div>
          <p style={s.eyebrow}>Administration</p>
          <p style={s.sidebarTitle}>Atlas Industries</p>
        </div>

        <nav style={s.nav}>
          {NAV.map(({ key, label }) => (
            <button
              key={key}
              style={page === key ? s.navItemActive : s.navItem}
              onClick={() => setPage(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div style={s.sidebarFooter}>
          <p style={s.userEmail}>{session.user.email}</p>
          <button style={s.logoutBtn} onClick={handleLogout}>Déconnexion</button>
          <a href="/" style={s.backLink}>← Voir l'organigramme</a>
        </div>
      </aside>

      <main style={s.main}>
        {page === "subsidiaries" && <SubsidiariesPage />}
        {page === "people"       && <PeoplePage />}
      </main>
    </div>
  );
}

const s = {
  loading: {
    display: "flex", alignItems: "center", justifyContent: "center",
    height: "100vh", fontFamily: "Inter, system-ui, sans-serif",
    color: "#687086", fontSize: 16,
  },
  shell: {
    display: "flex", minHeight: "100vh",
    fontFamily: "Inter, system-ui, sans-serif",
    background: "#f4f6f8", color: "#172033",
  },
  sidebar: {
    width: 240, flexShrink: 0,
    background: "#172033", color: "white",
    display: "flex", flexDirection: "column",
    padding: 24, gap: 32,
    position: "sticky", top: 0, height: "100vh",
  },
  eyebrow: {
    margin: 0,
    textTransform: "uppercase", letterSpacing: ".12em",
    fontSize: 11, fontWeight: 700, color: "#6377ff",
  },
  sidebarTitle: {
    margin: "6px 0 0", fontSize: 18, fontWeight: 800, color: "white",
  },
  nav: {
    display: "flex", flexDirection: "column", gap: 4, flex: 1,
  },
  navItem: {
    border: 0, borderRadius: 10, padding: "10px 14px",
    background: "transparent", color: "rgba(255,255,255,.6)",
    fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left",
  },
  navItemActive: {
    border: 0, borderRadius: 10, padding: "10px 14px",
    background: "rgba(255,255,255,.1)", color: "white",
    fontSize: 14, fontWeight: 700, cursor: "pointer", textAlign: "left",
  },
  sidebarFooter: {
    display: "flex", flexDirection: "column", gap: 8,
  },
  userEmail: {
    margin: 0, fontSize: 12, color: "rgba(255,255,255,.5)",
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
  },
  logoutBtn: {
    border: "1px solid rgba(255,255,255,.2)", borderRadius: 999,
    padding: "8px 14px", background: "transparent",
    color: "rgba(255,255,255,.7)", fontSize: 13, fontWeight: 600,
    cursor: "pointer", textAlign: "center",
  },
  backLink: {
    fontSize: 12, color: "rgba(255,255,255,.4)",
    textDecoration: "none", textAlign: "center",
  },
  main: {
    flex: 1, padding: 32, overflowY: "auto",
  },
};
