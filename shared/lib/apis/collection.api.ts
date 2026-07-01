import { gqlRequest } from "@qumra/shared/lib/utils/graphql";
import { cleanObject } from "@qumra/shared/lib/utils/object";
import type { Collection } from "@qumra/shared/lib/types";

interface FindCollectionsResponse {
  findAllCollections: {
    success: boolean;
    message?: string;
    data?: Collection[];
    pagination?: {
      totalItems?: number;
      totalPages?: number;
      currentPage?: number;
      limit?: number;
      hasNextPage?: boolean;
    };
  };
}

const FIND_COLLECTIONS_QUERY = `
  query FindAllCollections($input: FindAllCollectionsInput) {
    findAllCollections(input: $input) {
      message
      data {
        _id
        title
        slug
        productCount
        image { fileUrl }
        status
      }
      pagination {
        totalItems
        totalPages
        currentPage
        limit
        hasNextPage
      }
    }
  }
`;

export interface FindCollectionsParams {
  title?: string;
  limit?: number;
  page?: number;
  noPaginate?: boolean;
}

const DEFAULT_PAGE_SIZE = 50;

export async function findAllCollections(params: FindCollectionsParams = {}, signal?: AbortSignal) {
  const res = await gqlRequest<FindCollectionsResponse>(FIND_COLLECTIONS_QUERY, {
    input: cleanObject({
      title: params.title,
      page: params.page ?? 1,
      limit: params.limit ?? DEFAULT_PAGE_SIZE,
      status: "active",
      noPaginate: params.noPaginate,
    }),
  }, signal);
  return res.findAllCollections;
}
