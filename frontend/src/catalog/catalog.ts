export type Garment = "hoodie" | "tee" | "jacket" | "pants";
// created_at breaks ties so equal prices keep a stable order across pages.
export type ProductOrdering = "-created_at" | "price,-created_at" | "-price,-created_at";

export const GARMENT_COLORS: Record<Garment, string> = {
  hoodie: "#7A8F6A",
  tee: "#C9553A",
  jacket: "#9C6B3A",
  pants: "#4E6A8C",
};

const NEW_FOR_MS = 14 * 24 * 60 * 60 * 1000;

// Drawing shown when a product has no photo.
export function garmentFor(categoryName: string): Garment {
  const name = categoryName.toLowerCase();
  if (/hood|sweat/.test(name)) return "hoodie";
  if (/jacket|coat|bomber|fleece/.test(name)) return "jacket";
  if (/pant|jean|trouser|cargo|short/.test(name)) return "pants";
  return "tee";
}

export function isNewProduct(createdAt: string, now: Date = new Date()): boolean {
  const age = now.getTime() - Date.parse(createdAt);
  return age >= 0 && age <= NEW_FOR_MS;
}

export function buildProductQuery(
  search: string,
  page: number,
  categoryId: number | null,
  ordering: ProductOrdering,
): URLSearchParams {
  const params = new URLSearchParams({ page: String(page), ordering });
  if (search.trim()) params.set("search", search.trim());
  if (categoryId !== null) params.set("category", String(categoryId));
  return params;
}
