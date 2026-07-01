import { GraphQLClient, type RequestDocument, type Variables } from "graphql-request";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { ACCOUNTS_URL, GRAPHQL_ENDPOINT } from "@qumra/shared/lib/constants/api.constant";

interface GraphQLErrorEntry {
  message: string;
  extensions?: { code?: string } & Record<string, unknown>;
}

export class GraphQLRequestError extends Error {
  errors: GraphQLErrorEntry[];
  constructor(message: string, errors: GraphQLErrorEntry[] = []) {
    super(message);
    this.name = "GraphQLRequestError";
    this.errors = errors;
  }
}

const client = new GraphQLClient(GRAPHQL_ENDPOINT);

function buildHeaders(): Record<string, string> {
  const { token, app, locationId, posToken } = useAuth.getState();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    language: "ar",
  };
  const authToken = posToken ?? token;
  if (authToken) headers.Authorization = authToken;
  if (app) headers["x-app"] = app;
  if (locationId) headers["x-location-id"] = locationId;
  return headers;
}

let _signingOut = false;

async function handleUnauthorized() {
  if (_signingOut) return;
  _signingOut = true;

  await useAuth.getState().signOut();

  const cleaned = new URLSearchParams(window.location.search);
  for (const k of [
    "code",
    "subdomain",
    "token",
    "app",
    "location",
    "user_id",
    "user_name",
    "user_role",
    "user_email",
  ]) {
    cleaned.delete(k);
  }
  const qs = cleaned.toString();
  const newUrl = window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
  window.history.replaceState({}, "", newUrl);

  window.location.replace(`${ACCOUNTS_URL}/auth/login?client=POS_DASHBOARD`);
}

export async function gqlRequest<T = unknown>(
  query: RequestDocument,
  variables?: Variables,
  signal?: AbortSignal,
): Promise<T> {
  try {
    return await client.request<T>({
      document: query,
      variables: variables ?? {},
      requestHeaders: buildHeaders(),
      signal,
    });
  } catch (err: unknown) {
    const e = err as {
      response?: { status?: number; errors?: GraphQLErrorEntry[] };
      message?: string;
    };

    const errors = e?.response?.errors ?? [];
    const status = e?.response?.status;
    const isUnauthorizedMsg = errors.some(
      (err) =>
        typeof err.message === "string" &&
        err.message.toLowerCase().includes("unauthorized"),
    );
    if (status === 401 || (status === 500 && isUnauthorizedMsg)) {
      await handleUnauthorized();
    }

    const message = errors[0]?.message ?? e?.message ?? "GraphQL request failed";
    throw new GraphQLRequestError(message, errors);
  }
}
