import { gqlRequest } from "@qumra/shared/lib/utils/graphql";
import { cleanObject } from "@qumra/shared/lib/utils/object";
import type { Product } from "@qumra/shared/lib/types";

interface FindProductsResponse {
  products: {
    success: boolean;
    message?: string;
    data?: Product[];
    pagination?: {
      totalItems?: number;
      totalPages?: number;
      currentPage?: number;
      limit?: number;
      hasNextPage?: boolean;
    };
  };
}

const FIND_PRODUCTS_QUERY = `
  query FindAllProducts($input: FindAllProductsInput) {
    products: findAllProducts(input: $input) {
      message
      data {
        _id
        title
        status
        pricing { price compareAtPrice }
        identification { sku barcode }
        images { _id fileUrl }
        collections { _id title }
        quantity
        variantsCount
        variants {
          _id
          qid
          options {
            _id
            label
            value
            option { _id name }
          }
          pricing { price compareAtPrice }
          images { _id fileUrl }
          quantity
          allowBackorder
          trackQuantity
          createdAt
          updatedAt
        }
        options {
          _id
          qid
          name
          type
          values {
            _id
            qid
            product
            label
            type
            value
            colorCode
            image { _id fileUrl file app }
            sortOrder
            createdAt
            updatedAt
          }
          createdAt
          updatedAt
        }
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

export interface FindProductsParams {
  /** Search by product title. */
  title?: string;
  /** Filter by collection (category) _id. */
  collection?: string;
  page?: number;
  limit?: number;
  noPaginate?: boolean;
}

export async function findAllProducts(
  params: FindProductsParams = {},
  signal?: AbortSignal,
) {
  const res = await gqlRequest<FindProductsResponse>(
    FIND_PRODUCTS_QUERY,
    {
      input: cleanObject({
        title: params.title,
        collection: params.collection,
        page: params.page,
        limit: params.limit,
        status: "active",
        noPaginate: params.noPaginate,
      }),
    },
    signal,
  );
  return res.products;
}
