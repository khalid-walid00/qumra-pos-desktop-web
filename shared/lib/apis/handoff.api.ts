import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface ExchangeData {
  token: string;
  storeId: string;
  locationId?: string | null;
}

interface PosExchangeHandoffResponse {
  pos_exchangeHandoff: {
    success: boolean;
    message?: string;
    data?: ExchangeData | null;
  };
}

const EXCHANGE_MUTATION = `
  mutation PosExchangeHandoff($code: String!) {
    pos_exchangeHandoff(code: $code) {
      success
      message
      data {
        token
        storeId
        locationId
      }
    }
  }
`;

export async function exchangeCode(code: string) {
  const res = await gqlRequest<PosExchangeHandoffResponse>(EXCHANGE_MUTATION, { code });
  return res.pos_exchangeHandoff;
}
