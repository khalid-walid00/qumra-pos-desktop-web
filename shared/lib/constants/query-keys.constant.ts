export const QUERY_KEYS = {
  products: "products",
  collections: "collections",
  customers: "customers",
  locations: "locations",
  orders: "orders",
  countries: "countries",
  stores: "stores",
  currentShift: "currentShift",
} as const;

export type QueryKey = (typeof QUERY_KEYS)[keyof typeof QUERY_KEYS];
