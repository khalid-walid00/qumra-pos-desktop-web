import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

/* ─── Types ─── */

export interface ShiftUser {
  _id?: string;
  fullname?: string;
  email?: string;
  phone?: string;
  avatar?: string;
}

export interface CashMovement {
  _id?: string;
  type?: string;
  amount?: number;
  paymentMethod?: string;
  reference?: string;
  note?: string;
  by?: ShiftUser;
  at?: string;
}

export interface PaymentMethodBreakdown {
  method: string;
  amount: number;
  percentage: number;
}

export interface ShiftDrawerSummary {
  openingBalance: number;
  cashSales: number;
  cashRefunds: number;
  deposits: number;
  withdrawals: number;
  expectedInDrawer: number;
}

export interface ShiftSalesSummary {
  total: number;
  ordersCount: number;
  byPaymentMethod: PaymentMethodBreakdown[];
}

export interface ShiftSummary {
  drawer: ShiftDrawerSummary;
  sales: ShiftSalesSummary;
  durationMinutes: number;
}

export interface ShiftData {
  _id: string;
  store?: string;
  location?: string;
  cashier?: ShiftUser;
  status?: string;
  openingBalance?: number;
  openedAt?: string;
  openedBy?: ShiftUser;
  closedAt?: string;
  closedBy?: ShiftUser;
  countedBalance?: number;
  expectedBalance?: number;
  difference?: number;
  openingNote?: string;
  closingNote?: string;
  cashMovements?: CashMovement[];
  summary?: ShiftSummary;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreLogo {
  _id?: string;
  fileUrl?: string;
}

export interface StoreCountry {
  _id?: string;
  name?: string;
  image?: { image?: string; imageUrl?: string };
  code?: string;
  continent?: string;
  capital?: string;
  active?: boolean;
  deleted?: boolean;
  phonekey?: string;
  subdivisionType?: { ar?: string; en?: string };
  subdivisionTypePlural?: { ar?: string; en?: string };
}

export interface StoreCurrency {
  _id?: string;
  title?: string;
  currencyCode?: string;
  currencySymbol?: string;
}

export interface Store {
  _id: string;
  name?: string;
  subdomain?: string;
  platformId?: string;
  logo?: StoreLogo;
  headScript?: string;
  description?: string;
  deleted?: boolean;
  loginRequired?: boolean;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
  url?: string;
  generalSettings?: {
    country?: StoreCountry;
    currency?: StoreCurrency;
  };
}

/* ─── Response types ─── */

interface PosUpsertShiftResponse {
  pos_upsertShift: {
    success: boolean;
    message?: string;
    data?: ShiftData;
  };
}

interface PosCloseShiftResponse {
  pos_closeShift: {
    success: boolean;
    message?: string;
    data?: ShiftData;
  };
}

interface FindAllStoresResponse {
  findAllStores: {
    success: boolean;
    message?: string;
    data?: Store[];
    pagination?: {
      totalItems?: number;
      hasPreviousPage?: boolean;
      totalPages?: number;
      currentPage?: number;
      limit?: number;
      hasNextPage?: boolean;
    };
  };
}

interface PosCurrentShiftResponse {
  pos_currentShift: {
    success: boolean;
    message?: string;
    data?: ShiftData;
  };
}

/* ─── Queries / Mutations ─── */

const UPSERT_SHIFT_MUTATION = `
  mutation Pos_upsertShift($input: UpsertShiftInput!) {
    pos_upsertShift(input: $input) {
      success
      message
      data {
        _id
        store
        location
        cashier { _id fullname email phone avatar }
        status
        openingBalance
        openedAt
        openedBy { _id fullname email phone avatar }
        closedAt
        closedBy { _id fullname email phone avatar }
        countedBalance
        expectedBalance
        difference
        openingNote
        closingNote
        cashMovements { _id type amount paymentMethod reference note by { _id fullname email phone avatar } at }
        summary {
          drawer { openingBalance cashSales cashRefunds deposits withdrawals expectedInDrawer }
          sales { total ordersCount byPaymentMethod { method amount percentage } }
          durationMinutes
        }
        createdAt
        updatedAt
      }
    }
  }
`;

const CLOSE_SHIFT_MUTATION = `
  mutation Pos_closeShift($shiftId: ID!, $input: CloseShiftInput) {
    pos_closeShift(shiftId: $shiftId, input: $input) {
      success
      message
      data {
        _id
        store
        location
        cashier { _id fullname email phone avatar }
        status
        openingBalance
        openedAt
        openedBy { _id fullname email phone avatar }
        closedAt
        closedBy { _id fullname email phone avatar }
        countedBalance
        expectedBalance
        difference
        openingNote
        closingNote
        cashMovements { _id type amount paymentMethod reference note by { _id fullname email phone avatar } at }
        summary {
          drawer { openingBalance cashSales cashRefunds deposits withdrawals expectedInDrawer }
          sales { total ordersCount byPaymentMethod { method amount percentage } }
          durationMinutes
        }
        createdAt
        updatedAt
      }
    }
  }
`;

const FIND_ALL_STORES_QUERY = `
  query FindAllStores($nameSub: String, $input: PaginationInput) {
    findAllStores(name_sub: $nameSub, input: $input) {
      data {
        _id
        name
        subdomain
        platformId
        logo { _id fileUrl }
        headScript
        description
        deleted
        loginRequired
        active
        createdAt
        updatedAt
        url
        generalSettings {
          country { _id name image { image imageUrl } code continent capital active deleted phonekey subdivisionType { ar en } subdivisionTypePlural { ar en } }
          currency { _id title currencyCode currencySymbol }
        }
      }
      message
      pagination { totalItems hasPreviousPage totalPages currentPage limit hasNextPage }
      success
    }
  }
`;

const CURRENT_SHIFT_QUERY = `
  query Pos_currentShift {
    pos_currentShift {
      success
      message
      data {
        _id
        store
        location
        cashier { _id fullname email phone avatar }
        status
        openingBalance
        openedAt
        openedBy { _id fullname email phone avatar }
        closedAt
        closedBy { _id fullname email phone avatar }
        countedBalance
        expectedBalance
        difference
        openingNote
        closingNote
        cashMovements { _id type amount paymentMethod reference note by { _id fullname email phone avatar } at }
        summary {
          drawer { openingBalance cashSales cashRefunds deposits withdrawals expectedInDrawer }
          sales { total ordersCount byPaymentMethod { method amount percentage } }
          durationMinutes
        }
        createdAt
        updatedAt
      }
    }
  }
`;

/* ─── API functions ─── */

export interface UpsertShiftInput {
  shiftId?: string | null;
  openingBalance?: number | null;
  openingNote?: string | null;
  closingNote?: string | null;
}

export async function upsertShift(input: UpsertShiftInput, signal?: AbortSignal) {
  const res = await gqlRequest<PosUpsertShiftResponse>(UPSERT_SHIFT_MUTATION, { input }, signal);
  return res.pos_upsertShift;
}

export interface AddCashMovementInput {
  type: "DEPOSIT" | "WITHDRAWAL";
  amount: number;
  note?: string | null;
}

interface PosAddCashMovementResponse {
  pos_addShiftCashMovement: {
    success: boolean;
    message?: string;
    data?: ShiftData;
  };
}

const ADD_CASH_MOVEMENT_MUTATION = `
  mutation Pos_addShiftCashMovement($shiftId: ID!, $input: CashMovementInput!) {
    pos_addShiftCashMovement(shiftId: $shiftId, input: $input) {
      success
      message
      data {
        _id
        status
        openingBalance
        expectedBalance
        difference
        cashMovements { _id type amount note at }
      }
    }
  }
`;

export async function addCashMovement(shiftId: string, input: AddCashMovementInput, signal?: AbortSignal) {
  const res = await gqlRequest<PosAddCashMovementResponse>(ADD_CASH_MOVEMENT_MUTATION, {
    shiftId,
    input,
  }, signal);
  return res.pos_addShiftCashMovement;
}

export interface CloseShiftInput {
  countedBalance?: number | null;
  closingNote?: string | null;
}

export async function closeShift(shiftId: string, input?: CloseShiftInput, signal?: AbortSignal) {
  const res = await gqlRequest<PosCloseShiftResponse>(CLOSE_SHIFT_MUTATION, {
    shiftId,
    input: input ?? null,
  }, signal);
  return res.pos_closeShift;
}

export interface FindAllStoresParams {
  page?: number;
  limit?: number;
  noPaginate?: boolean;
}

const DEFAULT_PAGE_SIZE = 50;

export async function findAllStores(params: FindAllStoresParams = {}, signal?: AbortSignal) {
  const res = await gqlRequest<FindAllStoresResponse>(FIND_ALL_STORES_QUERY, {
    input: {
      page: params.page ?? 1,
      limit: params.limit ?? DEFAULT_PAGE_SIZE,
      sort: null,
      selected: null,
      noPaginate: params.noPaginate ?? null,
    },
  }, signal);
  return res.findAllStores;
}

export async function fetchCurrentShift() {
  const res = await gqlRequest<PosCurrentShiftResponse>(CURRENT_SHIFT_QUERY);
  return res.pos_currentShift;
}

export interface FindAllShiftsInput {
  page?: number | null;
  limit?: number | null;
  status?: string | null;
  cashier?: string | null;
  from?: string | null;
  to?: string | null;
  noPaginate?: boolean;
}

const FIND_ALL_SHIFTS_QUERY = `
  query Pos_findAllShifts($input: FindAllShiftsInput) {
    pos_findAllShifts(input: $input) {
      success
      message
      data {
        _id
        store
        location
        cashier { _id fullname email phone avatar }
        status
        openingBalance
        openedAt
        openedBy { _id fullname email phone avatar }
        closedAt
        closedBy { _id fullname email phone avatar }
        countedBalance
        expectedBalance
        difference
        openingNote
        closingNote
        cashMovements { _id type amount paymentMethod reference note by { _id fullname email phone avatar } at }
        summary {
          drawer { openingBalance cashSales cashRefunds deposits withdrawals expectedInDrawer }
          sales { total ordersCount byPaymentMethod { method amount percentage } }
          durationMinutes
        }
        createdAt
        updatedAt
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

interface FindAllShiftsResponse {
  pos_findAllShifts: {
    success: boolean;
    message?: string;
    data?: ShiftData[];
    pagination?: {
      totalItems?: number;
      totalPages?: number;
      currentPage?: number;
      limit?: number;
      hasNextPage?: boolean;
    };
  };
}

export async function findAllShifts(input?: FindAllShiftsInput, signal?: AbortSignal) {
  const res = await gqlRequest<FindAllShiftsResponse>(FIND_ALL_SHIFTS_QUERY, {
    input: input ?? null,
  }, signal);
  return res.pos_findAllShifts;
}

const FIND_SHIFT_QUERY = `
  query Pos_findShift($shiftId: ID!) {
    pos_findShift(shiftId: $shiftId) {
      success
      message
      data {
        _id
        store
        location
        cashier { _id fullname email phone avatar }
        status
        openingBalance
        openedAt
        openedBy { _id fullname email phone avatar }
        closedAt
        closedBy { _id fullname email phone avatar }
        countedBalance
        expectedBalance
        difference
        openingNote
        closingNote
        cashMovements { _id type amount paymentMethod reference note by { _id fullname email phone avatar } at }
        summary {
          drawer { openingBalance cashSales cashRefunds deposits withdrawals expectedInDrawer }
          sales { total ordersCount byPaymentMethod { method amount percentage } }
          durationMinutes
        }
        createdAt
        updatedAt
      }
    }
  }
`;

interface FindShiftResponse {
  pos_findShift: {
    success: boolean;
    message?: string;
    data?: ShiftData;
  };
}

export async function findShiftById(shiftId: string) {
  const res = await gqlRequest<FindShiftResponse>(FIND_SHIFT_QUERY, { shiftId });
  return res.pos_findShift;
}
