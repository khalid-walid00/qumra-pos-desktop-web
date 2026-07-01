export interface CollectionImage {
  fileUrl?: string;
}

/**
 * Collection (a.k.a. Category) — the full entity from `findAllCollections`.
 * Distinct from `ProductCollectionRef` which is the minimal shape nested inside a product.
 */
export interface Collection {
  _id: string;
  title?: string;
  slug?: string;
  productCount?: number;
  image?: CollectionImage | null;
  status?: string;
}
