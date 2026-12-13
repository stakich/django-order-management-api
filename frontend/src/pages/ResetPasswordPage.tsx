import { useState, type SubmitEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { confirmPasswordReset } from "../api/auth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

const inputClass = "mt-1 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    setError("");
    setIsSaving(true);

    try {
      await confirmPasswordReset({
        uid,
        token,
        new_password: String(form.get("new_password") ?? ""),
        new_password_confirm: String(form.get("new_password_confirm") ?? ""),
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[560px] flex-1 px-[max(4vw,16px)] py-12">
        <h1 className="mb-2 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">Choose a new password</h1>

        {!uid || !token ? (
          <p role="alert" className="text-red-700">
            This reset link is incomplete. <Link to="/forgot-password" className="underline">Ask for a new one</Link>.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-lg border border-line p-6">
            <label className="block">
              New password
              <input type="password" name="new_password" autoComplete="new-password" className={inputClass} required />
            </label>

            <label className="block">
              Confirm new password
              <input type="password" name="new_password_confirm" autoComplete="new-password" className={inputClass} required />
            </label>

            {error && (
              <p role="alert" className="text-red-700">
                {error} <Link to="/forgot-password" className="underline">Ask for a new link</Link>
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[46px] w-full rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
            >
              {isSaving ? "Saving..." : "Set new password"}
            </button>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
}
