import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { cancelOrder, getOrder, parseOrderId, startCheckout, type Order } from "../api/orders";
import { formatPrice, priceToCents } from "../cart/cart";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";

function OrderDetails({ id }: { id: number }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const location = useLocation();
  const checkoutError: unknown = location.state?.checkoutError;
  const [error, setError] = useState(typeof checkoutError === "string" ? checkoutError : "");
  const [observedAt, setObservedAt] = useState(Date.now);
  const checkoutRequest = useRef<AbortController | null>(null);
  const expiresAt = order?.status === "PENDING" ? Date.parse(order.expires_at) : null;

  useEffect(() => {
    const controller = new AbortController();
    getOrder(id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setOrder(data);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Could not load order");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      checkoutRequest.current?.abort();
    };
  }, [id]);

  useEffect(() => {
    if (expiresAt === null) return;
    const timeout = window.setTimeout(
      () => setObservedAt(Date.now()),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [expiresAt]);

  async function updateOrder(action: (orderId: number) => Promise<Order>) {
    if (working) return;

    setWorking(true);
    setError("");
    try {
      setOrder(await action(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update order");
    } finally {
      setWorking(false);
    }
  }

  async function pay() {
    if (working || checkoutRequest.current || expiresAt === null) return;
    if (expiresAt <= Date.now()) {
      setObservedAt(Date.now());
      return;
    }

    const controller = new AbortController();
    checkoutRequest.current = controller;
    setWorking(true);
    setError("");
    try {
      const url = await startCheckout(id, controller.signal);
      if (!controller.signal.aborted) window.location.assign(url);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Could not start checkout");
      }
    } finally {
      checkoutRequest.current = null;
      if (!controller.signal.aborted) setWorking(false);
    }
  }

  if (loading) return <p role="status">Loading order...</p>;
  if (!order) return <p role="alert" className="text-red-700">{error}</p>;

  const total = order.items.reduce(
    (sum, item) => sum + priceToCents(item.unit_price) * item.quantity,
    0,
  );
  const reservationExpired = expiresAt !== null && expiresAt <= observedAt;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-line p-5">
        <div className="flex flex-wrap justify-between gap-3">
          <p>Status: <strong>{order.status}</strong></p>
          <p>Total: <strong>{formatPrice(total)}</strong></p>
        </div>
        {order.status === "PENDING" && (
          <p className="mt-3 text-sm text-muted">
            Reservation expires: {new Date(order.expires_at).toLocaleString()}
          </p>
        )}
      </div>
      <section className="rounded-lg border border-line p-5">
        <h2 className="mb-3 font-serif text-2xl">Items</h2>
        <ul>
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between border-b border-line py-3 text-sm">
              <span>Product #{item.product} × {item.quantity}</span>
              <span>{formatPrice(priceToCents(item.unit_price) * item.quantity)}</span>
            </li>
          ))}
        </ul>
      </section>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {reservationExpired && <p className="text-amber-800">Reservation expired.</p>}
      <div className="flex flex-wrap gap-3">
        {expiresAt !== null && !reservationExpired && total > 0 && (
          <button
            type="button"
            disabled={working}
            onClick={pay}
            className="min-h-[46px] rounded-md bg-ink px-6 font-medium text-white disabled:opacity-55"
          >
            Pay by card or PayPal
          </button>
        )}
        <button
          type="button"
          disabled={working}
          onClick={() => updateOrder(getOrder)}
          className="min-h-11 rounded-md border-[1.5px] border-ink px-5 font-medium disabled:opacity-50"
        >
          Refresh status
        </button>
        {order.status === "PENDING" && (
          <button
            type="button"
            disabled={working}
            onClick={() => updateOrder(cancelOrder)}
            className="min-h-11 rounded-md border-[1.5px] border-red-300 px-5 font-medium text-red-700 disabled:opacity-50"
          >
            Cancel order
          </button>
        )}
      </div>
    </div>
  );
}

export default function OrderPage() {
  const { orderId = "" } = useParams();
  const id = parseOrderId(orderId);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto max-w-[900px] w-full flex-1 px-[max(4vw,16px)] py-12">
        <Link to="/orders" className="text-sm text-ink underline">My orders</Link>
        {id !== null ? (
          <>
            <h1 className="my-6 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">Order #{id}</h1>
            <OrderDetails key={id} id={id} />
          </>
        ) : (
          <h1 className="my-6 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">Invalid order ID</h1>
        )}
      </main>
      <Footer />
    </div>
  );
}
