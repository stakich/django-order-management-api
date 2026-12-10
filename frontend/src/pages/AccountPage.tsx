import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { changePassword } from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

export default function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [passwordError, setPasswordError] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  function handleLogout() {
    signOut();
    navigate("/", { replace: true });
  }

  async function handleChangePassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    setPasswordError("");
    setIsChangingPassword(true);

    try {
      await changePassword({
        current_password: String(form.get("current_password") ?? ""),
        new_password: String(form.get("new_password") ?? ""),
        new_password_confirm: String(form.get("new_password_confirm") ?? ""),
      });

      signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : "Could not change password",
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
    <main className="mx-auto max-w-[800px] w-full flex-1 px-[max(4vw,16px)] py-12">
      <h1 className="mb-8 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">My Account</h1>

      <div className="space-y-4 rounded-lg border border-line p-6">
        <p>
          <strong>Username:</strong> {user?.username}
        </p>

        <p>
          <strong>Email:</strong> {user?.email}
        </p>

        <Link to="/orders" className="block text-ink underline">
          View my orders
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[46px] rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
        >
          Logout
        </button>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="mt-8 space-y-4 rounded-lg border border-line p-6"
      >
        <h2 className="font-serif text-3xl">Change password</h2>

        <label className="block">
          Current password
          <input
            type="password"
            name="current_password"
            autoComplete="current-password"
            className="mt-1 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
            required
          />
        </label>

        <label className="block">
          New password
          <input
            type="password"
            name="new_password"
            autoComplete="new-password"
            className="mt-1 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
            required
          />
        </label>

        <label className="block">
          Confirm new password
          <input
            type="password"
            name="new_password_confirm"
            autoComplete="new-password"
            className="mt-1 block h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
            required
          />
        </label>

        {passwordError && (
          <p role="alert" className="text-red-700">
            {passwordError}
          </p>
        )}

        <button
          type="submit"
          disabled={isChangingPassword}
          className="min-h-[46px] rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
        >
          {isChangingPassword ? "Changing password..." : "Change password"}
        </button>
      </form>
    </main>
      <Footer />
    </div>
  );
}