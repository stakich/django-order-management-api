import { useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";

import { requestPasswordReset } from "../api/auth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    setError("");
    setIsSending(true);

    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset email");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md space-y-5 rounded-lg border border-line bg-white p-8">
          <h1 className="font-serif text-4xl">Forgot password</h1>

          {sent ? (
            <p role="status">
              If an account uses that email, a reset link is on its way. It expires in 1 hour.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <p className="text-muted">Enter your account email and we will send you a reset link.</p>

              <label className="block">
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  className="mt-2 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
                  required
                />
              </label>

              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

              <button
                type="submit"
                disabled={isSending}
                className="min-h-[46px] w-full rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
              >
                {isSending ? "Sending..." : "Send reset link"}
              </button>
            </form>
          )}

          <p className="text-center text-sm">
            <Link to="/login">Back to sign in</Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
