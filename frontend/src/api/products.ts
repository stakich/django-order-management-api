import { buildProductQuery, type ProductOrdering } from "../catalog/catalog";
import type { Category, Product } from "../types/product";

type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export async function getProducts(
  search: string,
  page: number,
  categoryId: number | null,
  ordering: ProductOrdering,
  signal: AbortSignal,
): Promise<PaginatedResponse<Product>> {
  const params = buildProductQuery(search, page, categoryId, ordering);

  const response = await fetch(`/api/v1/products/?${params}`, { signal });
  if (!response.ok) throw new Error(`Failed to fetch products (HTTP ${response.status})`);
  return (await response.json()) as PaginatedResponse<Product>;
}

export async function getCategories(signal: AbortSignal): Promise<Category[]> {
  const response = await fetch("/api/v1/categories/", { signal });
  if (!response.ok) throw new Error(`Failed to fetch categories (HTTP ${response.status})`);
  return (await response.json()) as Category[];
}
