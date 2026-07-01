import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface StockLocationCity {
  _id?: string;
  name?: string;
}

export interface StockLocationCountry {
  _id?: string;
  code?: string;
  name?: string;
}

export interface StockLocation {
  _id: string;
  name?: string;
  address1?: string;
  address2?: string;
  city?: StockLocationCity | null;
  country?: StockLocationCountry | null;
  zip?: string;
  phone?: string;
  store?: string;
  status?: string;
  isPrimary?: boolean;
  hasActiveInventory?: boolean;
  fulfillsOnlineOrders?: boolean;
  fulfillmentService?: string;
  shipsInventory?: boolean;
  deleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface FindAllStockLocationsResponse {
  findAllStockLocations: {
    success: boolean;
    message?: string;
    data?: StockLocation[];
  };
}

const LIST_QUERY = `
  query FindAllStockLocations($page: Int, $limit: Int, $search: String, $status: String, $selected: [String!]) {
    findAllStockLocations(page: $page, limit: $limit, search: $search, status: $status, selected: $selected) {
      success
      message
      data {
        zip
        updatedAt
        store
        status
        shipsInventory
        phone
        name
        isPrimary
        hasActiveInventory
        fulfillsOnlineOrders
        fulfillmentService
        deleted
        createdAt
        address2
        address1
        _id
        city {
          name
          _id
        }
        country {
          _id
          code
          name
        }
      }
    }
  }
`;

export interface FindAllStockLocationsParams {
  page?: number | null;
  limit?: number | null;
  search?: string | null;
  status?: string | null;
  selected?: string[] | null;
  noPaginate?: boolean;
}

export async function findAllStockLocations(params: FindAllStockLocationsParams = {}, signal?: AbortSignal) {
  const res = await gqlRequest<FindAllStockLocationsResponse>(LIST_QUERY, {
    page: params.page ?? null,
    limit: params.limit ?? null,
    search: params.search ?? null,
    status: params.status ?? null,
    selected: params.selected ?? null,
    noPaginate: params.noPaginate ?? null,
  }, signal);
  return res.findAllStockLocations;
}
