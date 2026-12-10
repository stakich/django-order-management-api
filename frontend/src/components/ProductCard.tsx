import { garmentFor, isNewProduct } from "../catalog/catalog";
import type { Product } from "../types/product";
import { GarmentArt } from "./GarmentArt";

type ProductCardProps = {
  product: Product;
  onAdd: () => void;
  addingDisabled: boolean;
  inCart: boolean;
};

export function ProductCard({ product, onAdd, addingDisabled, inCart }: ProductCardProps) {
  const sold = product.stock === 0;

  return (
    <article className="group flex flex-col gap-1.5">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-card">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${sold ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <GarmentArt
            garment={garmentFor(product.category_name)}
            className={`h-full w-full transition-transform duration-300 group-hover:-rotate-1 group-hover:scale-105 ${sold ? "opacity-45 grayscale" : ""}`}
          />
        )}
        {sold ? (
          <span className="absolute left-2.5 top-2.5 rounded bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">Sold</span>
        ) : (
          isNewProduct(product.created_at) && (
            <span className="absolute left-2.5 top-2.5 rounded bg-brown px-2.5 py-0.5 text-xs font-semibold text-onbrown">New</span>
          )
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2.5">
        <h3 className="font-medium">{product.name}</h3>
        <span className="whitespace-nowrap font-semibold">
          {Number(product.price).toLocaleString("en-IE", { style: "currency", currency: "EUR" })}
        </span>
      </div>
      <p className="text-[13px] text-muted">{product.category_name}</p>
      <button
        type="button"
        onClick={onAdd}
        disabled={sold || inCart || addingDisabled}
        className={`mt-1.5 min-h-[46px] w-full rounded-md border-[1.5px] px-5 font-medium disabled:cursor-not-allowed ${
          inCart ? "border-tan bg-tan" : "border-ink hover:bg-ink hover:text-white disabled:opacity-55 disabled:hover:bg-transparent disabled:hover:text-ink"
        }`}
      >
        {sold ? "Sold out" : inCart ? "In your bag ✓" : "Add to bag"}
      </button>
    </article>
  );
}
