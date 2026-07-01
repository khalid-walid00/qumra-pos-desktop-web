import { useAuth } from "@qumra/shared/lib/stores/auth";

export function hasScope(scope: string): boolean {
  const { operator } = useAuth.getState();
  if (!operator) return false;
  if (operator.isOwner) return true;
  return operator.scopes.includes(scope);
}

export function useHasScope(scope: string): boolean {
  const operator = useAuth((s) => s.operator);
  if (!operator) return false;
  if (operator.isOwner) return true;
  return operator.scopes.includes(scope);
}
