import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="overflow-hidden bg-brown pb-6 pt-12 text-onbrown">
      <div className="mx-auto max-w-[1240px] px-[max(4vw,16px)]">
        <div className="flex flex-wrap justify-between gap-5 text-[15px]">
          <nav aria-label="Footer">
            <Link to="/" className="block py-1 no-underline hover:underline">Shop all</Link>
            <Link to="/orders" className="block py-1 no-underline hover:underline">My orders</Link>
            <Link to="/account" className="block py-1 no-underline hover:underline">Account</Link>
          </nav>
          <p className="m-0 text-[#D8C8B1]">Test-mode store: no real payments are taken.</p>
        </div>
        <p className="mt-7 whitespace-nowrap font-serif text-[clamp(72px,19vw,260px)] leading-[.85]" aria-hidden="true">
          (store name)
        </p>
      </div>
    </footer>
  );
}
