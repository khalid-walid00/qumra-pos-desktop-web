import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface TaxData {
  _id: string;
  amount: number;
  amountType: string;
  app: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface GetTaxResponse {
  getTax: {
    success: boolean;
    message?: string;
    data?: TaxData | null;
  };
}

const GET_TAX_QUERY = `
  query GetTax {
    getTax {
      data {
        _id
        amount
        amountType
        app
        active
        createdAt
        updatedAt
      }
      message
      success
    }
  }
`;

export async function getTax(signal?: AbortSignal): Promise<TaxData | null> {
  try {
    const res = await gqlRequest<GetTaxResponse>(GET_TAX_QUERY, undefined, signal);
    const d = res.getTax;
    if (!d.success || !d.data || !d.data.active) return null;
    return d.data;
  } catch {
    return null;
  }
}
