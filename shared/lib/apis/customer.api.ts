import { gqlRequest } from "@qumra/shared/lib/utils/graphql";
import type { Customer, CustomerPagination } from "@qumra/shared/lib/types";

/* ─── GetAllCustomers ─── */

interface GetAllCustomersResponse {
  getAllCustomers: {
    success: boolean;
    message?: string;
    data?: Customer[];
    pagination?: CustomerPagination;
  };
}

const LIST_QUERY = `
  query GetAllCustomers($input: FindAllCustomersInput) {
    getAllCustomers(input: $input) {
      success
      pagination {
        currentPage
        hasNextPage
        limit
        totalItems
        totalPages
      }
      message
      data {
        verified
        updatedAt
        store
        qid
        orderCount
        lastSeen
        createdAt
        blocked
        _id
        account {
          verified
          updatedAt
          type
          status
          phone
          fullname
          email
          createdAt
          country
          blocked
          avatar
          _id
        }
      }
    }
  }
`;

export interface FindAllCustomersParams {
  sort?: string | null;
  phone?: string | null;
  page?: number | null;
  limit?: number | null;
  noPaginate?: boolean;
}

export async function findAllCustomers(params: FindAllCustomersParams = {}, signal?: AbortSignal) {
  const res = await gqlRequest<GetAllCustomersResponse>(LIST_QUERY, {
    input: {
      sort: params.sort ?? null,
      phone: params.phone ?? null,
      page: params.page != null ? Number(params.page) : null,
      limit: params.limit != null ? Number(params.limit) : null,
      noPaginate: params.noPaginate ?? null,
    },
  }, signal);
  return res.getAllCustomers;
}

/* ─── CreateCustomer ─── */

interface CreateCustomerResponse {
  createCustomer: {
    success: boolean;
    message?: string;
    data?: Customer;
  };
}

const CREATE_MUTATION = `
  mutation CreateCustomer($input: CreateCustomerInput!) {
    createCustomer(input: $input) {
      success
      data {
        _id
        qid
        store
        account {
          _id
          fullname
          phone
          email
          type
          verified
          blocked
          country
          status
          avatar
          createdAt
          updatedAt
        }
        blocked
        verified
        orderCount
        lastSeen
        createdAt
        updatedAt
      }
      message
    }
  }
`;

export interface CreateCustomerInput {
  fullname: string;
  phone?: string | null;
  email?: string | null;
  country?: string | null;
}

export async function createCustomer(input: CreateCustomerInput, signal?: AbortSignal) {
  const res = await gqlRequest<CreateCustomerResponse>(CREATE_MUTATION, {
    input,
  }, signal);
  return res.createCustomer;
}
