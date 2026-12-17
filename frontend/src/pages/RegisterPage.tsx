import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/auth";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

export default function RegisterPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    password_confirm: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (form.password !== form.password_confirm) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await register(form);
      navigate("/login", { replace: true });
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Registration failed"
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
        className="w-full max-w-md space-y-4 rounded-lg border border-line bg-white p-8"
      >
        <h1 className="font-serif text-4xl">Create account</h1>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        {(["username", "email", "password", "password_confirm"] as const).map(
          (field) => (
            <div key={field}>
              <label htmlFor={field} className="mb-2 block capitalize">
                {field.replace("_", " ")}
              </label>
              <input
                id={field}
                type={
                  field.includes("password")
                    ? "password"
                    : field === "email"
                      ? "email"
                      : "text"
                }
                className="h-12 w-full rounded-md border-[1.5px] border-line bg-white px-3"
                value={form[field]}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    [field]: event.target.value,
                  }))
                }
                required
              />
            </div>
          )
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[46px] rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
        >
          {loading ? "Creating account..." : "Register"}
        </button>

        <p className="text-center text-sm">
          Already registered?{" "}
          <Link to="/login" className="text-ink">
            Sign in
          </Link>
        </p>
      </form>
    </main>
      <Footer />
    </div>
  );
}