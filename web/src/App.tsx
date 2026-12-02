import { useEffect, useState } from "react";
import { api, setAccessToken, type AuthUser } from "./api.js";

type Mode = "login" | "register";

export function App() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .refresh()
      .then((r) => {
        setAccessToken(r.accessToken);
        return api.me();
      })
      .then((r) => setUser(r.user))
      .catch(() => setUser(null));
  }, []);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        await api.register(email, password);
      }
      const res = await api.login(email, password);
      setAccessToken(res.accessToken);
      setUser(res.user);
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown_error");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api.logout();
    setAccessToken(null);
    setUser(null);
  }

  if (user) {
    return (
      <main style={shell}>
        <h1>Signed in</h1>
        <p>{user.email}</p>
        <p>role: {user.role}</p>
        <button onClick={logout} style={button}>
          Log out
        </button>
      </main>
    );
  }

  return (
    <main style={shell}>
      <h1>{mode === "login" ? "Log in" : "Create account"}</h1>
      <input
        style={input}
        placeholder="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        style={input}
        placeholder="password (min 8 chars)"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <p style={{ color: "#c0392b" }}>{error}</p>}
      <button onClick={submit} disabled={busy} style={button}>
        {busy ? "..." : mode === "login" ? "Log in" : "Register"}
      </button>
      <button
        onClick={() => setMode(mode === "login" ? "register" : "login")}
        style={{ ...button, background: "transparent", color: "#2563eb" }}
      >
        {mode === "login" ? "Need an account?" : "Have an account?"}
      </button>
    </main>
  );
}

const shell: React.CSSProperties = {
  maxWidth: 360,
  margin: "80px auto",
  display: "flex",
  flexDirection: "column",
  gap: 12,
  fontFamily: "system-ui, sans-serif",
};

const input: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #cbd5e1",
  fontSize: 14,
};

const button: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 8,
  border: "none",
  background: "#2563eb",
  color: "white",
  fontSize: 14,
  cursor: "pointer",
};
