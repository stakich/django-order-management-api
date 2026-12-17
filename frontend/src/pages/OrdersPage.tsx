import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getOrders } from "../api/orders";
import type { Order } from "../api/orders";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

export default function OrdersPage() {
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

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto max-w-[1000px] w-full flex-1 px-[max(4vw,16px)] py-12">
        <h1 className="mb-8 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">My orders</h1>
        {loading ? (
          <p role="status">Loading orders...</p>
        ) : error ? (
          <p role="alert" className="text-red-700">{error}</p>
        ) : orders.length === 0 ? (
          <p>
            You have no orders yet.{" "}
            <Link className="text-ink underline" to="/">Browse products</Link>
          </p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line p-5 no-underline hover:bg-card"
              >
                <div>
                  <p className="font-semibold">Order #{order.id}</p>
                  <p className="text-sm text-muted">{new Date(order.created_at).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{order.status}</p>
                  <p className="text-xs text-muted">{order.items.length} product lines</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
