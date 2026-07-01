import { gqlRequest } from "@qumra/shared/lib/utils/graphql";
import { cleanObject } from "@qumra/shared/lib/utils/object";

export interface CountryImage {
  imageUrl?: string;
  image?: string;
}

export interface CountryCurrency {
  _id?: string;
  title?: string;
  currencySymbol?: string;
  currencyCode?: string;
}

export interface CountrySubdivision {
  en?: string;
  ar?: string;
}

export interface Country {
  _id: string;
  name?: string;
  code?: string;
  phonekey?: string;
  image?: CountryImage | null;
  currency?: CountryCurrency | null;
  continent?: string;
  capital?: string;
  active?: boolean;
  deleted?: boolean;
  subdivisionType?: CountrySubdivision | null;
  subdivisionTypePlural?: CountrySubdivision | null;
}

interface FindAllCountriesResponse {
  findAllCountries: {
    success: boolean;
    message?: string;
    data?: Country[];
    pagination?: {
      totalPages: number;
      totalItems: number;
      limit: number;
      hasPreviousPage: boolean;
      hasNextPage: boolean;
      currentPage: number;
    };
  };
}

const LIST_QUERY = `
  query FindAllCountries($input: GetAllCountriesInput) {
    findAllCountries(input: $input) {
      data {
        subdivisionTypePlural {
          en
          ar
        }
        subdivisionType {
          en
          ar
        }
        phonekey
        name
        image {
          imageUrl
          image
        }
        deleted
        currency {
          title
          currencySymbol
          currencyCode
          _id
        }
        continent
        code
        capital
        active
        _id
      }
      message
      success
      pagination {
        totalPages
        totalItems
        limit
        hasPreviousPage
        hasNextPage
        currentPage
      }
    }
  }
`;

export interface FindAllCountriesParams {
  limit?: number | null;
  page?: number | null;
  selected?: string[] | null;
  sort?: string | null;
  noPaginate?: boolean;
}

export async function findAllCountries(params: FindAllCountriesParams = {}, signal?: AbortSignal) {
  const res = await gqlRequest<FindAllCountriesResponse>(LIST_QUERY, {
    input: cleanObject({
      limit: params.limit ?? null,
      page: params.page,
      selected: params.selected,
      sort: params.sort,
      noPaginate: params.noPaginate,
    }),
  }, signal);
  return res.findAllCountries;
}
