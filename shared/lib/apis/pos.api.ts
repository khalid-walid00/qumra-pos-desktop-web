import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface PosOperatorRole {
  id: string;
  title: string;
  key: string | null;
}

export interface PosOperator {
  id: string;
  firstName: string;
  lastName: string;
  isOwner: boolean;
  role: PosOperatorRole;
}

export interface PosUnlockData {
  token: string;
  operator: PosOperator;
  scopes: string[];
  locationId: string;
}

interface PosUnlockResponse {
  pos_unlock: {
    success: boolean;
    message?: string;
    data?: PosUnlockData | null;
  };
}

const POS_UNLOCK_MUTATION = `
  mutation PosUnlock($pin: String!) {
    pos_unlock(pin: $pin) {
      success
      message
      data {
        token
        operator {
          id
          firstName
          lastName
          isOwner
          role {
            id
            title
            key
          }
        }
        scopes
        locationId
      }
    }
  }
`;

export async function posUnlock(pin: string) {
  const res = await gqlRequest<PosUnlockResponse>(POS_UNLOCK_MUTATION, { pin });
  return res.pos_unlock;
}
