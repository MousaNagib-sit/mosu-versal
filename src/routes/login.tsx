import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useState } from "react";
import { Shell } from "@/components/shell";
import { useAdminAuth } from "@/lib/admin-auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const { tx } = useI18n();
  const { isAuthenticated, username: activeUser, login, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const res = await login(username.trim(), password);
      if (!res.ok) {
        setError(tx("اسم المستخدم أو كلمة المرور غير صحيحة.", "Invalid username or password."));
        return;
      }
      await navigate({ to: "/studio" });
    } catch {
      setError(tx("تعذر تسجيل الدخول. حاول مرة أخرى.", "Sign-in failed. Try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <p className="chip">{tx("المشرف", "Supervisor")}</p>
        <h1 className="display mt-4 text-4xl font-extrabold">{tx("دخول لوحة التحكم", "Control panel sign-in")}</h1>
        <p className="mt-3 text-muted">
          {tx(
            "أدخل اسم المستخدم وكلمة المرور لفتح استوديو التحرير وإدارة المحتوى والاستشارات.",
            "Enter your username and password to open the editorial studio and manage content and bookings.",
          )}
        </p>

        {isAuthenticated ? (
          <div className="card mt-6 grid gap-4 p-6">
            <p className="text-sm font-bold text-sage">
              {tx(`مسجّل الدخول باسم: ${activeUser}`, `Signed in as: ${activeUser}`)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="pill pill-primary" onClick={() => void navigate({ to: "/studio" })}>
                {tx("الانتقال إلى لوحة التحكم", "Go to control panel")}
              </button>
              <button type="button" className="pill pill-quiet" onClick={logout}>
                {tx("تسجيل الخروج", "Sign out")}
              </button>
            </div>
          </div>
        ) : (
          <form className="card mt-6 grid gap-4 p-6" onSubmit={onSubmit}>
            <label className="grid gap-1.5 text-sm font-bold">
              {tx("اسم المستخدم", "Username")}
              <input
                required
                dir="ltr"
                autoComplete="username"
                className="field text-start"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              {tx("كلمة المرور", "Password")}
              <input
                required
                type="password"
                dir="ltr"
                autoComplete="current-password"
                className="field text-start"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error && <p className="text-sm font-bold text-umber">{error}</p>}
            <button type="submit" className="pill pill-primary w-fit" disabled={pending}>
              <Lock className="size-4" aria-hidden />
              {pending ? tx("جارٍ التحقق…", "Verifying…") : tx("دخول", "Sign in")}
            </button>
          </form>
        )}
      </div>
    </Shell>
  );
}
