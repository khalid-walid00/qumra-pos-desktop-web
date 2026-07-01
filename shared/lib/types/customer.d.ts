export interface CustomerAccount {
  _id: string;
  fullname?: string;
  phone?: string;
  email?: string;
  type?: string;
  verified?: boolean;
  blocked?: boolean;
  country?: string;
  status?: string;
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  _id: string;
  qid?: string;
  store?: string;
  verified?: boolean;
  blocked?: boolean;
  orderCount?: number;
  lastSeen?: string;
  createdAt?: string;
  updatedAt?: string;
  account?: CustomerAccount | null;
}

export interface CustomerPagination {
  currentPage?: number;
  hasNextPage?: boolean;
  limit?: number;
  totalItems?: number;
  totalPages?: number;
}
