import { useEffect, useState } from "react";
import { api, setAccessToken, isMfaChallenge, type AuthUser } from "./api.js";

type Mode = "login" | "register";

export function App() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");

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
      if (isMfaChallenge(res)) {
        setMfaToken(res.mfaToken);
      } else {
        setAccessToken(res.accessToken);
        setUser(res.user);
        setPassword("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown_error");
    } finally {
      setBusy(false);
    }
  }

  async function verifyMfa() {
    if (!mfaToken) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.mfaVerify(mfaToken, mfaCode.trim());
      setAccessToken(res.accessToken);
      setUser(res.user);
      setMfaToken(null);
      setMfaCode("");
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
        <MfaPanel />
        <button onClick={logout} style={button}>
          Log out
        </button>
      </main>
    );
  }

  if (mfaToken) {
    return (
      <main style={shell}>
        <h1>Two-factor code</h1>
        <p style={{ color: "#475569" }}>Enter the 6-digit code from your authenticator app.</p>
        <input
          style={input}
          placeholder="123456"
          inputMode="numeric"
          value={mfaCode}
          onChange={(e) => setMfaCode(e.target.value)}
        />
        {error && <p style={{ color: "#c0392b" }}>{error}</p>}
        <button onClick={verifyMfa} disabled={busy} style={button}>
          {busy ? "..." : "Verify"}
        </button>
        <button
          onClick={() => {
            setMfaToken(null);
            setMfaCode("");
            setError(null);
          }}
          style={{ ...button, background: "transparent", color: "#2563eb" }}
        >
          Cancel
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

function MfaPanel() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .mfaStatus()
      .then((r) => setEnabled(r.mfaEnabled))
      .catch(() => setEnabled(null));
  }, []);

  async function run(fn: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown_error");
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () =>
    run(async () => {
      const r = await api.mfaSetup();
      setQr(r.qrDataUrl);
      setRecoveryCodes(null);
    });

  const confirmEnable = () =>
    run(async () => {
      const r = await api.mfaEnable(code.trim());
      setRecoveryCodes(r.recoveryCodes);
      setEnabled(true);
      setQr(null);
      setCode("");
    });

  const disable = () =>
    run(async () => {
      await api.mfaDisable(code.trim());
      setEnabled(false);
      setRecoveryCodes(null);
      setCode("");
    });

  return (
    <section style={panel}>
      <strong>Two-factor authentication</strong>
      {enabled === null && <p style={muted}>…</p>}

      {enabled === false && !qr && (
        <button onClick={startSetup} disabled={busy} style={button}>
          Enable 2FA
        </button>
      )}

      {qr && (
        <>
          <p style={muted}>Scan with your authenticator app, then enter the code.</p>
          <img src={qr} alt="2FA QR code" width={160} height={160} />
          <input
            style={input}
            placeholder="123456"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button onClick={confirmEnable} disabled={busy} style={button}>
            Confirm
          </button>
        </>
      )}

      {recoveryCodes && (
        <div style={{ ...muted, fontFamily: "monospace" }}>
          <p>Save these recovery codes — each works once:</p>
          {recoveryCodes.map((c) => (
            <div key={c}>{c}</div>
          ))}
        </div>
      )}

      {enabled === true && !recoveryCodes && (
        <>
          <p style={muted}>2FA is on. Enter a code (or recovery code) to turn it off.</p>
          <input
            style={input}
            placeholder="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button onClick={disable} disabled={busy} style={{ ...button, background: "#dc2626" }}>
            Disable 2FA
          </button>
        </>
      )}

      {error && <p style={{ color: "#c0392b" }}>{error}</p>}
    </section>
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

const panel: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  padding: 16,
  border: "1px solid #e2e8f0",
  borderRadius: 10,
};

const muted: React.CSSProperties = { color: "#475569", fontSize: 13, margin: 0 };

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
