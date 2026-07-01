import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

/* ─── GraphQL types matching the schema ─── */

export interface PosSyncInput {
  batchId: string;
  deviceId?: string | null;
  customers?: SyncCustomerInput[] | null;
  shifts?: SyncShiftInput[] | null;
  orders?: SyncOrderInput[] | null;
}

export interface SyncCustomerInput {
  clientOpId: string;
  tempId: string;
  occurredAt: string;
  fullname: string;
  phone?: string | null;
  email?: string | null;
  country?: string | null;
}

export interface SyncShiftInput {
  clientOpId: string;
  tempId: string;
  openedAt: string;
  openingBalance?: number | null;
  openingNote?: string | null;
  closeClientOpId?: string | null;
  closedAt?: string | null;
  countedBalance?: number | null;
  closingNote?: string | null;
  cashMovements?: SyncCashMovementInput[] | null;
}

export interface SyncCashMovementInput {
  clientOpId: string;
  tempId: string;
  at: string;
  type: string;
  amount: number;
  paymentMethod?: string | null;
  reference?: string | null;
  note?: string | null;
}

export interface SyncOrderInput {
  clientOpId: string;
  tempId: string;
  occurredAt: string;
  shiftTempId?: string | null;
  shiftId?: string | null;
  customerTempId?: string | null;
  customerId?: string | null;
  pos_handel: string;
  shippingAddressId?: string | null;
  note?: string | null;
  items?: SyncOrderItemInput[] | null;
  customItems?: SyncCustomOrderItemInput[] | null;
  paymentMethodId?: string | null;
  COD?: boolean | null;
  financialStatus?: string | null;
  applyTax?: boolean | null;
  marketId?: string | null;
  currencyId?: string | null;
  shippingPrice?: number | null;
  discount?: number | null;
  discountType?: string | null;
  tax?: number | null;
  taxType?: string | null;
  couponCode?: string | null;
}

export interface SyncOrderItemInput {
  productId: string;
  variantId?: string | null;
  options?: string[] | null;
  quantity: number;
  note?: string | null;
}

export interface SyncCustomOrderItemInput {
  name: string;
  quantity: number;
  price: number;
  weight?: number | null;
  note?: string | null;
}

export interface SyncResultItem {
  kind: string;
  clientOpId: string;
  tempId?: string | null;
  status: string;
  serverId?: string | null;
  error?: { code: string; message: string; details?: unknown } | null;
}

export interface PosSyncResponse {
  batchId: string;
  success: boolean;
  processedCount: number;
  failedCount: number;
  durationMs: number;
  results: SyncResultItem[];
}

interface PosSyncResponseData {
  pos_syncOfflineOperations: PosSyncResponse;
}

const POS_SYNC_MUTATION = `
  mutation PosSyncOfflineOperations($input: PosSyncInput!) {
    pos_syncOfflineOperations(input: $input) {
      batchId
      success
      processedCount
      failedCount
      durationMs
      results {
        kind
        clientOpId
        tempId
        status
        serverId
        error { code message details }
      }
    }
  }
`;

export async function callSyncMutation(input: PosSyncInput): Promise<PosSyncResponse> {
  const result = await gqlRequest<PosSyncResponseData>(POS_SYNC_MUTATION, { input });
  return result.pos_syncOfflineOperations;
}
