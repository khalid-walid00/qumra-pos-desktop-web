import { gqlRequest } from "@qumra/shared/lib/utils/graphql";
import type { CalculatedOfferGroup, Discount } from "@qumra/shared/lib/types";

interface BackendOrderStatus {
  code?: string;
}

interface BackendPaymentFull {
  name?: string;
  key?: string;
}

interface BackendPaymentMethod {
  payment?: BackendPaymentFull | null;
}

interface BackendManualPayment {
  name?: string;
  key?: string;
}

interface BackendAccountUser {
  fullname?: string;
}

interface BackendAccount {
  account?: BackendAccountUser | null;
}

interface BackendSalesLead {
  firstName?: string;
}

interface BackendCreatedBy {
  _id?: string;
  fullname?: string;
  email?: string;
  phone?: string;
}

interface BackendProductData {
  title?: string;
}

interface BackendVariantOptionEntry {
  label?: string;
}

interface BackendVariantData {
  options?: BackendVariantOptionEntry[];
}

interface BackendOrderItem {
  _id?: string;
  productId?: string;
  variantId?: string;
  productData?: BackendProductData | null;
  variantData?: BackendVariantData | null;
  quantity?: number;
  price?: number;
  totalPrice?: number;
}

export interface BackendOrder {
  _id: string;
  status?: BackendOrderStatus;
  orderStatus?: string;
  financialStatus?: string;
  isPaid?: boolean;
  paymentType?: string;
  paymentMethod?: BackendPaymentMethod | null;
  manualPayment?: BackendManualPayment | null;
  handel?: string;
  pos_handel?: string;
  totalPrice?: number;
  totalPriceWithTax?: number;
  taxAmount?: number;
  taxType?: string;
  taxValue?: number;
  createdAt?: string;
  note?: string;
  account?: BackendAccount | null;
  salesLead?: BackendSalesLead | null;
  createdBy?: BackendCreatedBy | null;
  items?: BackendOrderItem[];
}

interface PaginationInfo {
  totalItems?: number;
  totalPages?: number;
  currentPage?: number;
  hasNextPage?: boolean;
}

interface FindOrdersResponse {
  findAllOrders: {
    success: boolean;
    data: BackendOrder[];
    pagination?: PaginationInfo;
  };
}

interface CreateOrderResponse {
  createOrder: {
    success: boolean;
    message?: string;
    data?: BackendOrder;
  };
}

const FIND_ORDERS_QUERY = `
  query FindAllOrders($input: FindAllOrdersInput) {
    findAllOrders(input: $input) {
      success
      data {
        _id
        status { code }
        orderStatus
        financialStatus
        isPaid
        paymentMethod {
          payment { name key }
        }
        manualPayment { name key }
        paymentType
        handel
        pos_handel
        taxAmount
        taxType
        taxValue
        totalPriceWithTax
        totalPrice
        createdAt
        note
        account { account { fullname } }
        salesLead { firstName }
        createdBy { _id fullname email phone }
        items {
          _id
          productId
          variantId
          productData { title }
          variantData { options { label } }
          quantity
          price
          totalPrice
        }
      }
      pagination {
        totalItems
        totalPages
        currentPage
        hasNextPage
      }
    }
  }
`;

const CREATE_ORDER_MUTATION = `
  mutation CreateOrder($input: CreateOrderDashboardInput!) {
    createOrder(input: $input) {
      success
      message
      data {
        _id
        totalPrice
        totalPriceWithTax
        taxAmount
        isPaid
        paymentType
        createdAt
      }
    }
  }
`;

export interface FindOrdersParams {
  limit?: number | null;
  page?: number | null;
  noPaginate?: boolean;
  input?: Record<string, unknown> | null;
}

export async function findAllOrders(params: FindOrdersParams = {}, signal?: AbortSignal) {
  const input: Record<string, unknown> = {
    limit: params.limit ?? null,
    page: params.page ?? null,
    noPaginate: params.noPaginate ?? null,
    ...(params.input ?? {}),
  };
  const res = await gqlRequest<FindOrdersResponse>(FIND_ORDERS_QUERY, { input }, signal);
  return res.findAllOrders;
}

export interface CreateOrderItem {
  productId: string;
  quantity: number;
}

export interface CreateOrderPayload {
  items: CreateOrderItem[];
  applyTax?: boolean;
  note?: string;
  discount?: number;
  discountType?: "percentage" | "fixed";
}

export async function createOrder(input: CreateOrderPayload) {
  const res = await gqlRequest<CreateOrderResponse>(CREATE_ORDER_MUTATION, {
    input,
  });
  return res.createOrder;
}

/* ─── Calculate Order Price ─── */

export interface CalculatePriceItem {
  productId: string;
  variantId?: string | null;
  options?: string | null;
  quantity: number;
}

export interface CalculateCustomItem {
  name: string;
  quantity: number;
  price: number;
  weight?: number | null;
  note?: string | null;
}

export interface CalculatePriceInput {
  items: CalculatePriceItem[];
  customItems?: CalculateCustomItem[];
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

export interface CalculatePriceItemResult {
  productId?: string;
  variantId?: string;
  productTitle?: string;
  quantity?: number;
  price?: number;
  totalPrice?: number;
  totalSavings?: number;
  compareAtPrice?: number;
  totalCompareAtPrice?: number;
  itemOfferDiscount?: number;
}

export interface CalculatedPricing {
  totalPrice?: number;
  discountAmount?: number;
  discountType?: string;
  totalPriceAfterDiscount?: number;
  taxAmount?: number;
  totalPriceWithTax?: number;
  shippingPrice?: number;
  priceWithShipping?: number;
  totalCompareAtPrice?: number;
  totalSavings?: number;
  items?: CalculatePriceItemResult[];
  offers?: CalculatedOfferGroup;
}

interface CalculatePriceResponse {
  calculateOrderPrice: {
    success: boolean;
    message?: string;
    data?: CalculatedPricing;
  };
}

const CALCULATE_PRICE_QUERY = `
  query CalculateOrderPrice($input: CalculatePosOrderPriceInput!) {
    calculateOrderPrice(input: $input) {
      success
      message
      data {
        totalPrice
        discountAmount
        discountType
        totalPriceAfterDiscount
        taxAmount
        totalPriceWithTax
        shippingPrice
        priceWithShipping
        totalCompareAtPrice
        totalSavings
        items {
          productId
          variantId
          productTitle
          quantity
          price
          totalPrice
          totalSavings
          compareAtPrice
          totalCompareAtPrice
          itemOfferDiscount
        }
        offers {
          applied {
            offerId
            title
            type
            method
            discountsTotal
            freeItemsTotalQty
          }
          hasOffers
          totalDiscount
        }
      }
    }
  }
`;

function mapDiscountType(type: Discount["type"]): string | null {
  if (type === "pct") return "percentage";
  if (type === "amount") return "fixed";
  return null;
}

export interface BuildCalculatePriceInputParams {
  lines: { id: string; productId: string; qty: number; variantId?: string }[];
  discount: Discount;
  customTax?: Discount | null;
}

export function buildCalculatePriceInput({
  lines,
  discount,
  customTax,
}: BuildCalculatePriceInputParams): CalculatePriceInput {
  return {
    items: lines.map((l) => ({
      productId: l.productId || l.id,
      variantId: l.variantId ?? null,
      options: null,
      quantity: l.qty,
    })),
    customItems: [],
    applyTax: true,
    marketId: null,
    currencyId: null,
    shippingPrice: null,
    discount: discount.value > 0 ? discount.value : null,
    discountType: discount.value > 0 ? mapDiscountType(discount.type) : null,
    tax: customTax?.value ? customTax.value : null,
    taxType: customTax?.value ? mapDiscountType(customTax.type) : null,
    couponCode: null,
  };
}

export async function calculateOrderPrice(
  input: CalculatePriceInput,
  signal?: AbortSignal,
) {
  const res = await gqlRequest<CalculatePriceResponse>(
    CALCULATE_PRICE_QUERY,
    { input },
    signal,
  );
  return res.calculateOrderPrice;
}

/* ─── Create POS Order ─── */

export interface PosOrderItem {
  productId: string;
  variantId?: string | null;
  options?: string | null;
  quantity: number;
  note?: string | null;
}

export interface PosCustomItem {
  name: string;
  quantity: number;
  price: number;
  weight?: number | null;
  note?: string | null;
}

export interface CreatePosOrderInput {
  customerId?: string | null;
  shippingAddressId?: string | null;
  note?: string | null;
  items: PosOrderItem[];
  customItems?: PosCustomItem[];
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

  pos_handel?: string | null;
}

export interface PosOrderData {
  _id?: string;
  totalPrice?: number;
  totalPriceWithTax?: number;
  taxAmount?: number;
  isPaid?: boolean;
  createdAt?: string;
}

interface CreatePosOrderResponse {
  createPosOrder: {
    success: boolean;
    message?: string;
    offers?: unknown;
    data?: PosOrderData;
  };
}

const CREATE_POS_ORDER_MUTATION = `
  mutation CreatePosOrder($input: CreatePosOrderInput!) {
    createPosOrder(input: $input) {
      success
      message
      offers
      data
    }
  }
`;

export function buildCreatePosOrderInput(params: {
  customerId?: string | null;
  items: { id: string; productId: string; qty: number; variantId?: string }[];
  discount: Discount;
  customTax?: Discount | null;
  note?: string | null;
  paymentMethodId?: string | null;
  applyTax?: boolean;
  currencyId?: string | null;
  financialStatus?: string | null;
  pos_handel?: string | null;
}): CreatePosOrderInput {
  const input: CreatePosOrderInput = {
    customerId: params.customerId ?? null,
    items: params.items.map((l) => ({
      productId: l.productId || l.id,
      variantId: l.variantId ?? null,
      options: null,
      quantity: l.qty,
      note: null,
    })),
  };
  if (params.note) input.note = params.note;
  if (params.paymentMethodId) input.paymentMethodId = params.paymentMethodId;
  if (params.financialStatus) input.financialStatus = params.financialStatus;
  if (params.currencyId) input.currencyId = params.currencyId;
  if (params.pos_handel) input.pos_handel = params.pos_handel;
  if (params.discount.value > 0) {
    input.discount = params.discount.value;
    input.discountType = mapDiscountType(params.discount.type);
  }
  if (params.customTax?.value) {
    input.tax = params.customTax.value;
    input.taxType = mapDiscountType(params.customTax.type);
  }
  input.applyTax = params.applyTax ?? true;
  return input;
}

export async function createPosOrder(input: CreatePosOrderInput, signal?: AbortSignal) {
  const res = await gqlRequest<CreatePosOrderResponse>(
    CREATE_POS_ORDER_MUTATION,
    { input },
    signal,
  );
  return res.createPosOrder;
}

/* ─── Update POS Order ─── */

export interface UpdatePosOrderItemInput {
  productId: string;
  variantId?: string | null;
  options?: string[] | null;
  quantity: number;
  unitPrice?: number | null;
  note?: string | null;
}

export interface UpdatePosCustomOrderItemInput {
  name: string;
  quantity: number;
  price: number;
  weight?: number | null;
  note?: string | null;
}

export interface UpdatePosOrderInput {
  customerId?: string | null;
  note?: string | null;
  items?: UpdatePosOrderItemInput[];
  customItems?: UpdatePosCustomOrderItemInput[];
  paymentMethodId?: string | null;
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
  pos_handel?: string | null;
}

interface UpdatePosOrderResponse {
  updatePosOrder: {
    success: boolean;
    message?: string;
    data?: PosOrderData;
  };
}

const UPDATE_POS_ORDER_MUTATION = `
  mutation UpdatePosOrder($id: ID!, $input: UpdatePosOrderInput!) {
    updatePosOrder(id: $id, input: $input) {
      success
      message
      data
    }
  }
`;

export async function updatePosOrder(
  id: string,
  input: UpdatePosOrderInput,
  signal?: AbortSignal,
) {
  const res = await gqlRequest<UpdatePosOrderResponse>(
    UPDATE_POS_ORDER_MUTATION,
    { id, input },
    signal,
  );
  return res.updatePosOrder;
}

/* ─── Update Order Status ─── */

export interface UpdateOrderStatusInput {
  orderStatus?: string | null;
  financialStatus?: string | null;
  fulfillmentStatus?: string | null;
}

interface UpdateOrderStatusResponse {
  updateOrderStatus: {
    success: boolean;
    message?: string;
    data?: PosOrderData;
  };
}

const UPDATE_ORDER_STATUS_MUTATION = `
  mutation UpdateOrderStatus($id: ID!, $input: UpdateOrderStatusInput!) {
    updateOrderStatus(id: $id, input: $input) {
      success
      message
      data
    }
  }
`;

export async function updateOrderStatus(
  id: string,
  input: UpdateOrderStatusInput,
  signal?: AbortSignal,
) {
  const res = await gqlRequest<UpdateOrderStatusResponse>(
    UPDATE_ORDER_STATUS_MUTATION,
    { id, input },
    signal,
  );
  return res.updateOrderStatus;
}

/* ─── Return POS Order ─── */

export async function returnPosOrder(id: string, signal?: AbortSignal) {
  return updateOrderStatus(id, { financialStatus: "refunded" }, signal);
}
