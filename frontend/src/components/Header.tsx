import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { useCart } from "../cart/useCart";
import type { Category } from "../types/product";
import { Ticker } from "./Ticker";

type HeaderProps = {
  search?: string;
  onSearchChange?: (value: string) => void;
  categories?: Category[];
  categoryId?: number | null;
  onCategoryChange?: (id: number | null) => void;
};

const navButton =
  "min-h-11 border-b-2 px-0.5 text-[15px] hover:border-line";
const accountLink = "hidden min-h-11 items-center px-1 text-sm hover:underline sm:inline-flex";

export function Header({ search, onSearchChange, categories, categoryId = null, onCategoryChange }: HeaderProps) {
  const { user, isInitializing, signOut } = useAuth();
  const { count } = useCart();
  const [searchOpen, setSearchOpen] = useState(Boolean(search));

  return (
    <>
      <Ticker />
      <header className="sticky top-0 z-10 border-b border-line bg-white">
        <div className="mx-auto max-w-[1240px] px-[max(4vw,16px)]">
          <div className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-1">
            <Link to="/" className="mr-auto font-serif text-[26px] no-underline sm:text-[30px]">
              Store name
            </Link>

            <nav aria-label="Categories" className="order-last flex w-full gap-x-[18px] overflow-x-auto [scrollbar-width:none] md:order-none md:w-auto md:flex-wrap">
              {categories && onCategoryChange ? (
                <>
                  <button
                    type="button"
                    aria-pressed={categoryId === null}
                    onClick={() => onCategoryChange(null)}
                    className={`${navButton} shrink-0 ${categoryId === null ? "border-ink" : "border-transparent"}`}
                  >
                    Shop all
                  </button>
                  {categories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={categoryId === category.id}
                      onClick={() => onCategoryChange(category.id)}
                      className={`${navButton} shrink-0 ${categoryId === category.id ? "border-ink" : "border-transparent"}`}
                    >
                      {category.name}
                    </button>
                  ))}
                </>
              ) : (
                <Link to="/" className={`${navButton} inline-flex items-center border-transparent`}>
                  Shop all
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-x-1 sm:gap-x-2">
              {onSearchChange && (
                <button
                  type="button"
                  aria-label="Search"
                  aria-expanded={searchOpen}
                  aria-controls="site-search"
                  onClick={() => setSearchOpen((open) => !open)}
                  className="grid h-11 w-11 place-items-center rounded-full hover:bg-tan"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </button>
              )}

              {!isInitializing && (
                <Link
                  to={user ? "/account" : "/login"}
                  aria-label={user ? `Account, ${user.username}` : "Sign in"}
                  className="grid h-11 w-11 place-items-center rounded-full hover:bg-tan sm:hidden"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" />
                  </svg>
                </Link>
              )}

              {!isInitializing &&
                (user ? (
                  <>
                    <Link to="/orders" className={accountLink}>My orders</Link>
                    <Link to="/account" className={accountLink}>{user.username}</Link>
                    <button type="button" onClick={signOut} className={accountLink}>Log out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className={accountLink}>Sign in</Link>
                    <Link to="/register" className={accountLink}>Register</Link>
                  </>
                ))}

              <Link
                to="/cart"
                aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-tan px-3.5 font-medium no-underline"
              >
                Bag
                <span className="inline-grid h-[22px] min-w-[22px] place-items-center rounded-full bg-accent px-1 text-xs text-white">
                  {count}
                </span>
              </Link>
            </div>
          </div>

          {onSearchChange && searchOpen && (
            <div id="site-search" role="search" className="pb-3">
              <label htmlFor="site-search-input" className="sr-only">Search pieces</label>
              <input
                id="site-search-input"
                type="search"
                autoFocus
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search hoodies, tees, jackets, pants"
                className="h-12 w-full rounded-md border-[1.5px] border-line bg-card px-4 text-base"
              />
            </div>
          )}
        </div>
      </header>
    </>
  );
}
