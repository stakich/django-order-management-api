import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getOrders, type Order } from "../api/orders";
import { useAuth } from "../auth/useAuth";
import { formatPrice, priceToCents } from "../cart/cart";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

const statusStyles: Record<Order["status"], string> = {
  PAID: "bg-green-100 text-green-800",
  PENDING: "bg-amber-100 text-amber-800",
  CANCELLED: "bg-stone-200 text-stone-700",
};

function orderTotalCents(order: Order): number {
  return order.items.reduce((sum, item) => sum + priceToCents(item.unit_price) * item.quantity, 0);
}

export default function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getOrders(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setOrders(data);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Could not load orders");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function handleLogout() {
    signOut();
    navigate("/", { replace: true });
  }

  const paid = orders.filter((order) => order.status === "PAID");
  const pending = orders.filter((order) => order.status === "PENDING");
  const spentCents = paid.reduce((sum, order) => sum + orderTotalCents(order), 0);
  const recent = [...orders]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 3);

  const stats = [
    { label: "Orders", value: String(orders.length) },
    { label: "Awaiting payment", value: String(pending.length) },
    { label: "Total spent", value: formatPrice(spentCents) },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-[max(4vw,16px)] py-12">
        <h1 className="mb-8 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">My account</h1>

        <section className="flex flex-wrap items-center gap-5 rounded-lg bg-card p-6">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 flex-none items-center justify-center rounded-full bg-ink font-serif text-3xl uppercase text-white"
          >
            {user?.username.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-3xl leading-tight">{user?.username}</p>
            <p className="truncate text-muted">{user?.email}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/account/password"
              className="inline-flex min-h-[46px] items-center rounded-md border-[1.5px] border-ink px-5 font-medium no-underline"
            >
              Change password
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[46px] rounded-md bg-ink px-5 font-medium text-white"
            >
              Log out
            </button>
          </div>
        </section>

        {error ? (
          <p role="alert" className="mt-8 text-red-700">{error}</p>
        ) : (
          <>
            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-line p-5">
                  <dt className="text-sm text-muted">{stat.label}</dt>
                  <dd className="mt-1 text-2xl font-semibold">{loading ? "…" : stat.value}</dd>
                </div>
              ))}
            </dl>

            <section className="mt-10">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="font-serif text-3xl">Recent orders</h2>
                <Link to="/orders" className="text-sm underline">View all orders</Link>
              </div>

              {loading ? (
                <p role="status">Loading orders...</p>
              ) : recent.length === 0 ? (
                <div className="rounded-lg border-[1.5px] border-dashed border-line px-4 py-10 text-center">
                  <p className="mb-4 text-muted">You have no orders yet.</p>
                  <Link to="/" className="inline-flex min-h-11 items-center rounded-md border-[1.5px] border-ink px-5 font-medium no-underline">
                    Browse pieces
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {recent.map((order) => (
                    <li key={order.id}>
                      <Link
                        to={`/orders/${order.id}`}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line p-5 no-underline hover:bg-card"
                      >
                        <div>
                          <p className="font-semibold">Order #{order.id}</p>
                          <p className="text-sm text-muted">{new Date(order.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[order.status]}`}>
                            {order.status}
                          </span>
                          <strong className="font-semibold">{formatPrice(orderTotalCents(order))}</strong>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
