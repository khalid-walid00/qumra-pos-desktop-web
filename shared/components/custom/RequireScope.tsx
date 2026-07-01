import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { LockKeyhole } from "lucide-react";

interface RequireScopeProps {
  scope: string;
  children: ReactNode;
  fallback?: ReactNode;
}

export function RequireScope({ scope, children, fallback }: RequireScopeProps) {
  const { t } = useTranslation();
  const operator = useAuth((s) => s.operator);

  if (!operator) return null;

  const hasAccess = operator.isOwner || operator.scopes.includes(scope);

  if (hasAccess) return <>{children}</>;

  if (fallback) return <>{fallback}</>;

  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
      <div className="text-center">
        <div className="bg-destructive/10 text-destructive mx-auto mb-4 inline-flex size-14 items-center justify-center rounded-2xl">
          <LockKeyhole size={24} />
        </div>
        <h2 className="text-foreground mb-2 text-lg font-bold">
          {t("common.requiredPermission")}
        </h2>
        <p className="text-muted-foreground mx-auto max-w-xs text-sm leading-relaxed">
          {t("common.missingPermission", { scope: t(`scopes.${scope}`) })}
        </p>
      </div>
    </div>
  );
}
