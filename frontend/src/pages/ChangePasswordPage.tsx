import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { changePassword } from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

const inputClass = "mt-1 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3";

export default function ChangePasswordPage() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    setError("");
    setIsSaving(true);

    try {
      await changePassword({
        current_password: String(form.get("current_password") ?? ""),
        new_password: String(form.get("new_password") ?? ""),
        new_password_confirm: String(form.get("new_password_confirm") ?? ""),
      });

      signOut();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[560px] flex-1 px-[max(4vw,16px)] py-12">
        <Link to="/account" className="text-sm underline">Back to account</Link>
        <h1 className="mb-2 mt-4 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">Change password</h1>
        <p className="mb-8 text-muted">You will be signed out and asked to sign in with your new password.</p>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-line p-6">
          <label className="block">
            Current password
            <input type="password" name="current_password" autoComplete="current-password" className={inputClass} required />
          </label>

          <label className="block">
            New password
            <input type="password" name="new_password" autoComplete="new-password" className={inputClass} required />
          </label>

          <label className="block">
            Confirm new password
            <input type="password" name="new_password_confirm" autoComplete="new-password" className={inputClass} required />
          </label>

          {error && <p role="alert" className="text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className="min-h-[46px] w-full rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
          >
            {isSaving ? "Changing password..." : "Change password"}
          </button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
