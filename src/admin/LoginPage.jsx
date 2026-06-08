import React, { useState } from "react";
import { supabase } from "../lib/supabase.js";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) setError(error.message);
    setLoading(false);
  }

  return (
    <div style={s.shell}>
      <form style={s.card} onSubmit={handleSubmit}>
        <p style={s.eyebrow}>Administration</p>
        <h1 style={s.title}>Connexion</h1>

        {error && <p style={s.error}>{error}</p>}

        <label style={s.label}>Email</label>
        <input
          style={s.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />

        <label style={s.label}>Mot de passe</label>
        <input
          style={s.input}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button style={s.button} type="submit" disabled={loading}>
          {loading ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}

const s = {
  shell: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f4f6f8",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  card: {
    background: "white",
    borderRadius: 24,
    padding: "40px 48px",
    width: "100%",
    maxWidth: 420,
    boxShadow: "0 24px 70px rgba(23,32,51,.14)",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  eyebrow: {
    margin: 0,
    textTransform: "uppercase",
    letterSpacing: ".12em",
    fontSize: 12,
    fontWeight: 700,
    color: "#6377ff",
  },
  title: {
    margin: "0 0 12px",
    fontSize: 28,
    color: "#172033",
  },
  label: {
    fontSize: 13,
    fontWeight: 700,
    color: "#172033",
    marginTop: 6,
  },
  input: {
    border: "1px solid rgba(23,32,51,.14)",
    borderRadius: 999,
    padding: "11px 16px",
    fontSize: 15,
    fontFamily: "inherit",
    outline: "none",
    background: "#f8fafc",
  },
  button: {
    marginTop: 12,
    border: 0,
    borderRadius: 999,
    padding: "12px 24px",
    background: "#172033",
    color: "white",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
  },
  error: {
    margin: 0,
    padding: "10px 14px",
    borderRadius: 10,
    background: "#fff0f0",
    color: "#c0392b",
    fontSize: 13,
  },
};
