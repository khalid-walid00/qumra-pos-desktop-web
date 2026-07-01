export interface Migration {
  id: string;
  description: string;
  migrate: () => Promise<void>;
}
