import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { startCheckout } from "../api/orders";
import { useAuth } from "../auth/useAuth";
import { formatPrice, priceToCents } from "../cart/cart";
import { useCart } from "../cart/useCart";
import { garmentFor } from "../catalog/catalog";
import { Footer } from "../components/Footer";
import { GarmentArt } from "../components/GarmentArt";
import { Header } from "../components/Header";

export default function CartPage() {
  const { user, isInitializing } = useAuth();
  const { items, totalCents, remove, setQuantity, placeOrder, isPlacingOrder } = useCart();
  const [error, setError] = useState("");
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const busy = isPlacingOrder || isCheckingOut;
  const navigate = useNavigate();

  async function handleCheckout() {
    if (!user) {
      navigate("/login", { state: { from: "/cart" } });
      return;
    }
    if (isCheckingOut) return;

    setError("");
    setIsCheckingOut(true);
    let orderId: number | null = null;
    try {
      const order = await placeOrder();
      if (!order) return;
      orderId = order.id;
      const url = await startCheckout(order.id);
      if (/^\/cart\/?$/i.test(window.location.pathname)) window.location.assign(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start checkout";
      // The order exists and holds the pieces even if Stripe failed: send the user there to retry.
      if (orderId !== null) navigate(`/orders/${orderId}`, { state: { checkoutError: message } });
      else setError(message);
    } finally {
      setIsCheckingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-[max(4vw,16px)] py-12">
        <h1 className="mb-8 font-serif text-[clamp(36px,5vw,56px)] leading-[1.05]">Your bag</h1>
        {items.length === 0 ? (
          <div className="rounded-lg border-[1.5px] border-dashed border-line px-4 py-12 text-center">
            <p className="mb-4 text-muted">Your bag is empty.</p>
            <Link to="/" className="inline-flex min-h-11 items-center rounded-md border-[1.5px] border-ink px-5 font-medium no-underline">
              Browse pieces
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
            <ul className="h-fit divide-y divide-line border-y border-line">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4">
                  <div className="h-28 w-[90px] flex-none overflow-hidden rounded-md bg-card">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <GarmentArt garment={garmentFor(item.name)} className="h-full w-full" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-medium">{item.name}</h2>
                    <div className="mt-2 flex items-center gap-4">
                      <div className="inline-flex items-center rounded-md border-[1.5px] border-line">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="h-10 w-10 text-lg disabled:opacity-40"
                          disabled={busy || item.quantity <= 1}
                          onClick={() => setQuantity(item.id, item.quantity - 1)}
                        >
                          −
                        </button>
                        <span aria-live="polite" className="w-8 text-center font-medium">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          className="h-10 w-10 text-lg disabled:opacity-40"
                          disabled={busy || item.quantity >= item.stock}
                          onClick={() => setQuantity(item.id, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      {item.quantity >= item.stock && (
                        <span className="text-xs text-muted">{item.stock === 1 ? "Only one available" : `Max ${item.stock}`}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="-ml-1 mt-1 min-h-11 px-1 text-sm underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => remove(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                  <strong className="whitespace-nowrap font-semibold">
                    {formatPrice(priceToCents(item.price) * item.quantity)}
                  </strong>
                </li>
              ))}
            </ul>
            <aside className="h-fit rounded-lg bg-card p-6">
              <h2 className="mb-4 font-serif text-3xl">Order summary</h2>
              <div className="mb-5 flex justify-between">
                <span>Subtotal</span>
                <strong className="font-semibold">{formatPrice(totalCents)}</strong>
              </div>
              {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
              <button
                type="button"
                disabled={busy || isInitializing}
                onClick={handleCheckout}
                className="min-h-[46px] w-full rounded-md bg-ink px-5 font-medium text-white disabled:opacity-55"
              >
                {busy ? "Redirecting to checkout..." : user ? "Checkout" : "Sign in to checkout"}
              </button>
              <p className="mt-3 text-[13px] text-muted">Pay by card, Apple Pay, Google Pay or PayPal. Your pieces are reserved while you pay.</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
