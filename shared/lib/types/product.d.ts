export type CategoryId = string;

export interface Category {
  id: CategoryId;
  label: string;
  count?: number;
  hint?: string;
}

export interface ProductImage {
  _id?: string;
  fileUrl?: string;
}

export interface ProductPricing {
  price?: number;
  compareAtPrice?: number;
  originalPrice?: number;
}

export interface ProductIdentification {
  sku?: string;
  barcode?: string;
}

export interface ProductCollectionRef {
  _id: string;
  title?: string;
  productCount?: number;
}

export interface VariantOptionRef {
  _id: string;
  label: string;
  value?: string | null;
  option: {
    _id: string;
    name: string;
  };
}

export interface Variant {
  _id: string;
  qid?: string;
  options: VariantOptionRef[];
  pricing?: ProductPricing;
  identification?: ProductIdentification;
  images?: ProductImage[];
  quantity: number;
  allowBackorder: boolean;
  trackQuantity: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OptionValueImage {
  _id?: string;
  fileUrl?: string;
  file?: string;
  app?: string;
  notFound?: boolean;
}

export interface OptionValue {
  _id: string;
  qid?: string;
  product?: string;
  label: string;
  type?: string;
  value?: string | null;
  colorCode?: string | null;
  image?: OptionValueImage | null;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductOption {
  _id: string;
  qid?: string;
  name: string;
  type?: string;
  values: OptionValue[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  _id: string;
  title?: string;
  status?: string;
  pricing?: ProductPricing;
  identification?: ProductIdentification;
  images?: ProductImage[];
  collections?: ProductCollectionRef[];
  quantity?: number;
  variants?: Variant[];
  variantsCount?: number;
  options?: ProductOption[];
}
