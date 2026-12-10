import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { formatPrice, priceToCents } from "../cart/cart";
import { useCart } from "../cart/useCart";
import { garmentFor } from "../catalog/catalog";
import { Footer } from "../components/Footer";
import { GarmentArt } from "../components/GarmentArt";
import { Header } from "../components/Header";

export default function CartPage() {
  const { user, isInitializing } = useAuth();
  const { items, totalCents, remove, placeOrder, isPlacingOrder } = useCart();
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleCreateOrder() {
    if (!user) {
      navigate("/login", { state: { from: "/cart" } });
      return;
    }

    setError("");
    try {
      const order = await placeOrder();
      if (order && /^\/cart\/?$/i.test(window.location.pathname)) {
        navigate(`/orders/${order.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create order");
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
                    {item.quantity > 1 && <p className="text-sm text-muted">Quantity {item.quantity}</p>}
                    <button
                      type="button"
                      className="-ml-1 mt-1 min-h-11 px-1 text-sm underline disabled:opacity-50"
                      disabled={isPlacingOrder}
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
                disabled={isPlacingOrder || isInitializing}
                onClick={handleCreateOrder}
                className="min-h-[46px] w-full rounded-md bg-ink px-5 font-medium text-white disabled:opacity-55"
              >
                {isPlacingOrder ? "Creating order..." : user ? "Place order" : "Sign in to order"}
              </button>
              <p className="mt-3 text-[13px] text-muted">Each piece is reserved for you once you place the order.</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
