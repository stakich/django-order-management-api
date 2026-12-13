import { useEffect, useState } from "react";
import { getCategories, getProducts } from "./api/products";
import { useCart } from "./cart/useCart";
import { garmentFor, type Garment, type ProductOrdering } from "./catalog/catalog";
import { Footer } from "./components/Footer";
import { GarmentArt } from "./components/GarmentArt";
import { Header } from "./components/Header";
import { ProductCard } from "./components/ProductCard";
import type { Category, Product } from "./types/product";

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const { add, items, isPlacingOrder } = useCart();
  const [ordering, setOrdering] = useState<ProductOrdering>("-created_at");
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categoriesError, setCategoriesError] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    getCategories(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          // "uncategorized" is the fallback bucket from migration 0004, not a shop section.
          setCategories(data.filter((category) => category.is_active && category.slug !== "uncategorized"));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setCategoriesError(true);
      });

    return () => controller.abort();
  }, []);


useEffect(() => {
  const controller = new AbortController();

  const timeout = window.setTimeout(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await getProducts(
        search,
        page,
        categoryId,
        ordering,
        controller.signal
      );

      if (controller.signal.aborted) return;

      setProducts(data.results);
      setTotal(data.count);
      setHasNextPage(data.next !== null);
    } catch (err) {
      if (controller.signal.aborted) return;

      console.error(err);
      setError("Could not load products. Try again in a moment.");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, search ? 350 : 0);

  return () => {
    window.clearTimeout(timeout);
    controller.abort();
  };
}, [search, page, categoryId, ordering]);


  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function selectCategory(id: number | null) {
    setCategoryId(id);
    setPage(1);
  }

  const inCart = new Set(items.map((item) => item.id));
  const selectedCategory = categories.find((category) => category.id === categoryId);
  const shopTitle = search.trim()
    ? `Results for “${search.trim()}”`
    : selectedCategory?.name ?? "Just dropped";

  return (
    <div className="min-h-screen">
      <Header
        search={search}
        onSearchChange={handleSearchChange}
        categories={categories}
        categoryId={categoryId}
        onCategoryChange={selectCategory}
      />

      <main>
        <section className="bg-brown pb-[clamp(28px,4vw,48px)] pt-[clamp(36px,5vw,64px)] text-onbrown">
          <div className="mx-auto max-w-[1240px] px-[max(4vw,16px)]">
            <h1 className="mx-auto max-w-[15ch] text-balance text-center font-serif text-[clamp(40px,6.4vw,84px)] leading-[1.05]">
              Your next favourite piece already has a story
            </h1>
            <p className="mx-auto mt-4 max-w-[52ch] text-center text-[#E4D6C2]">
              Streetwear for him and her, picked one piece at a time. No restocks, no duplicates.
            </p>
            <ClothesRail />
            {categories.length > 0 && (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
                {categories.slice(0, 3).map((category) => (
                  <a
                    key={category.id}
                    href="#products"
                    onClick={() => selectCategory(category.id)}
                    className="flex flex-col items-center gap-1.5 rounded-lg border-[1.5px] border-onbrown/50 bg-white/5 p-2 text-center text-sm no-underline hover:bg-white/15 sm:flex-row sm:gap-3.5 sm:p-2.5 sm:pr-3.5 sm:text-left sm:text-base"
                  >
                    <GarmentArt garment={garmentFor(category.name)} className="h-10 w-10 flex-none rounded-md bg-white/10 sm:h-14 sm:w-14" />
                    <span className="font-medium">Shop {category.name.toLowerCase()}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="products" className="mx-auto max-w-[1240px] scroll-mt-28 px-[max(4vw,16px)] py-[clamp(40px,6vw,80px)]">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2 className="font-serif text-[clamp(34px,4.4vw,52px)] leading-[1.05]">{shopTitle}</h2>
              {!loading && !error && (
                <p className="mt-2 text-sm text-muted">
                  {total} {total === 1 ? "piece" : "pieces"}
                  {categoryId !== null && (
                    <>
                      {" · "}
                      <button type="button" onClick={() => selectCategory(null)} className="underline">
                        Show all categories
                      </button>
                    </>
                  )}
                </p>
              )}
              {categoriesError && (
                <p role="alert" className="mt-2 text-sm text-red-700">Could not load categories.</p>
              )}
            </div>
            <div>
              <label htmlFor="sort" className="mr-2 text-sm text-muted">Sort by</label>
              <select
                id="sort"
                value={ordering}
                onChange={(event) => {
                  setOrdering(event.target.value as ProductOrdering);
                  setPage(1);
                }}
                className="h-11 rounded-md border-[1.5px] border-line bg-white px-3"
              >
                <option value="-created_at">Newest first</option>
                <option value="price,-created_at">Price, low to high</option>
                <option value="-price,-created_at">Price, high to low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p role="status" className="py-12 text-muted">Loading pieces...</p>
          ) : error ? (
            <p role="alert" className="mt-7 rounded-lg border border-red-200 p-8 text-red-700">{error}</p>
          ) : products.length === 0 ? (
            <div className="mt-7 rounded-lg border-[1.5px] border-dashed border-line px-4 py-12 text-center">
              <p className="mb-3">Nothing on the rail matches that.</p>
              <button
                type="button"
                onClick={() => {
                  handleSearchChange("");
                  selectCategory(null);
                }}
                className="min-h-11 rounded-md border-[1.5px] border-ink px-5 font-medium"
              >
                Show every piece
              </button>
            </div>
          ) : (
            <>
              <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] sm:gap-x-5 sm:gap-y-9">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={() => add(product)}
                    addingDisabled={isPlacingOrder}
                    inCart={inCart.has(product.id)}
                  />
                ))}
              </div>
              <div className="mt-10 flex items-center justify-between">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  className="min-h-11 rounded-md border-[1.5px] border-ink px-5 font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm text-muted">Page {page}</span>
                <button
                  type="button"
                  disabled={!hasNextPage}
                  onClick={() => setPage((value) => value + 1)}
                  className="min-h-11 rounded-md border-[1.5px] border-ink px-5 font-medium disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </section>

        <section className="bg-tan py-[clamp(40px,6vw,72px)]">
          <div className="mx-auto grid max-w-[1240px] items-start gap-7 px-[max(4vw,16px)] md:grid-cols-2">
            <h2 className="font-serif text-[clamp(32px,4vw,48px)] leading-[1.05]">How one-of-one shopping works</h2>
            <ol className="grid gap-[18px]">
              {STEPS.map(([title, text], index) => (
                <li key={title} className="grid grid-cols-[44px_1fr] gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brown font-serif text-[22px] text-onbrown">
                    {index + 1}
                  </span>
                  <span>
                    <b className="block font-semibold">{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

const STEPS = [
  ["Spot it", "Every listing is a single piece. What you see is exactly what arrives."],
  ["Bag it", "Adding to your bag and placing the order reserves the piece for you while you pay."],
  ["Pay by card or PayPal", "Checkout runs on Stripe: cards, Apple Pay, Google Pay and PayPal. If you leave without paying, the piece goes back on the rail."],
] as const;

const RAIL: [Garment, string, number, number][] = [
  ["hoodie", "#7A8F6A", 150, -2],
  ["tee", "#E9E2D3", 380, 1.5],
  ["jacket", "#9C6B3A", 600, -1],
  ["pants", "#4E6A8C", 820, 2],
  ["tee", "#C9553A", 1040, -1.5],
];

function ClothesRail() {
  return (
    <svg
      viewBox="0 0 1200 330"
      role="img"
      aria-label="A clothes rail with a hoodie, tee, jacket, pants and another tee hanging on it"
      className="mt-[18px] block h-auto w-full"
    >
      <rect x="40" y="26" width="1120" height="8" rx="4" fill="#C9B497" />
      <rect x="40" y="34" width="1120" height="4" fill="rgba(0,0,0,.25)" />
      {RAIL.map(([garment, color, x, tilt], index) => (
        <g key={index} transform={`translate(${x - 100} 12) rotate(${tilt} 100 30)`}>
          <path
            d="M100 4q10 0 10 9t-10 12L28 56h144L100 25"
            fill="none"
            stroke="#C9B497"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <GarmentArt garment={garment} color={color} y="36" width="200" height={garment === "pants" ? 230 : 200} />
          {index === 2 && (
            <g transform="translate(136 96) rotate(8)">
              <path d="M0 0h70v40H0z" fill="#F6EFE4" />
              <circle cx="10" cy="20" r="4" fill="#4A2E05" />
              <text x="20" y="26" fontSize="13" fill="#4A2E05">1 of 1</text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
