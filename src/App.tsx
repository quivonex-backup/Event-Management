import { useState, type FormEvent } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";

function HomePage() {
  return (
    <main>
      <h1>Event Management</h1>
      <Link to="/admin/login">Admin login</Link>
    </main>
  );
}

function AdminLoginPage() {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const fields = new FormData(event.currentTarget);
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fields.get("email"),
          password: fields.get("password"),
        }),
      });

      if (response.status >= 500) {
        setMessage("Login service unavailable. Check the Django terminal.");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || data.detail || "Login failed. Please try again.");
        return;
      }

      if (data.user?.role !== "ADMIN") {
        setMessage("An admin account is required to open this panel.");
        return;
      }

      setMessage("Admin login successful.");
    } catch {
      setMessage("Could not complete login. Check that Django and Vite are running.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h1>Admin login</h1>

      <form onSubmit={handleLogin}>
        <p>
          <label htmlFor="admin-email">Email address</label>
          <br />
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            required
          />
        </p>

        <p>
          <label htmlFor="admin-password">Password</label>
          <br />
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </p>

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </button>
        <p role="status">{message}</p>
      </form>

      <Link to="/">Back to website</Link>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
      </Routes>
    </BrowserRouter>
  );
}