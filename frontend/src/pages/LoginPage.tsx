import { useState, type SubmitEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

export default function LoginPage() {
  const navigate = useNavigate();
  const { state } = useLocation();

  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signIn(username, password);
      const from: unknown = state?.from;
      const canReturn =
        typeof from === "string" &&
        /^\/(?:cart|orders(?:\/[1-9]\d*)?|checkout\/(?:success|cancel))(?:\?[^#]*)?$/.test(from);
      navigate(canReturn ? from : "/account", { replace: true });
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Login failed"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-lg border border-line bg-white p-8"
      >
        <h1 className="font-serif text-4xl">Sign in</h1>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="username" className="mb-2 block">
            Username
          </label>
          <input
            id="username"
            className="h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
          <Link to="/forgot-password" className="mt-2 inline-block text-sm underline">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[46px] rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <p className="text-center text-sm">
          No account?{" "}
          <Link to="/register" className="text-ink">
            Register
          </Link>
        </p>
      </form>
    </main>
      <Footer />
    </div>
  );
}
