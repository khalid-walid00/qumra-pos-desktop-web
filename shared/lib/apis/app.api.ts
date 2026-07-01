import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface AppCurrency {
  _id: string;
  title?: string;
  currencyCode?: string;
  currencySymbol?: string;
}

export interface AppCountry {
  _id: string;
  name?: string;
  code?: string;
  phonekey?: string;
}

export interface AppLogo {
  _id?: string;
  fileUrl?: string;
}

export interface AppData {
  _id: string;
  name?: string;
  subdomain?: string;
  logo?: AppLogo | null;
  generalSettings?: {
    country?: AppCountry | null;
    currency?: AppCurrency | null;
  } | null;
}

interface FindCurrentAppResponse {
  findCurrentApp: {
    success: boolean;
    message?: string;
    data?: AppData | null;
  };
}

const FIND_CURRENT_APP_QUERY = `
  query FindCurrentApp {
    findCurrentApp {
      success
      message
      data {
        _id
        name
        subdomain
        generalSettings {
          country {
            _id
            name
            code
            phonekey
          }
          currency {
            _id
            title
            currencyCode
            currencySymbol
          }
        }
      }
    }
  }
`;

export async function findCurrentApp(signal?: AbortSignal): Promise<AppData | null> {
  try {
    const res = await gqlRequest<FindCurrentAppResponse>(
      FIND_CURRENT_APP_QUERY,
      undefined,
      signal,
    );
    const d = res.findCurrentApp;
    if (!d.success || !d.data) return null;
    return d.data;
  } catch {
    return null;
  }
}
