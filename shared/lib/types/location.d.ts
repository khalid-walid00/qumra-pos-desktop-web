export interface Location {
  _id: string;
  name: string;
  status: string;
  isPrimary: boolean;
  address1?: string | null;
  city?: { name?: string | null } | null;
}
