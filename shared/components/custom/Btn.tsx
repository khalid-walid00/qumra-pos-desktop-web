import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { Button, type ButtonProps as ShadButtonProps } from "@qumra/shared/components/ui/button";
import { cn } from "@qumra/shared/lib/utils/cn";

type Variant = "primary" | "default" | "ghost" | "soft" | "danger" | "dark";
type Size = "sm" | "md" | "lg" | "xl";

const variantMap: Record<Variant, NonNullable<ShadButtonProps["variant"]>> = {
  primary: "default",
  default: "outline",
  ghost: "ghost",
  soft: "secondary",
  danger: "destructive",
  dark: "default",
};

const sizeMap: Record<Size, NonNullable<ShadButtonProps["size"]>> = {
  sm: "sm",
  md: "default",
  lg: "lg",
  xl: "xl",
};

interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  variant?: Variant;
  size?: Size;
  children?: ReactNode;
  full?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  style?: CSSProperties;
}

/**
 * Legacy Btn — thin shim over shadcn `Button` for backward compatibility.
 * Prefer `@/components/ui/button` directly in new code.
 */
export function Btn({
  variant = "default",
  size = "md",
  full,
  icon,
  iconRight,
  className,
  children,
  ...rest
}: BtnProps) {
  return (
    <Button
      variant={variantMap[variant]}
      size={sizeMap[size]}
      className={cn(
        full && "w-full",
        variant === "dark" &&
          "bg-foreground text-background hover:bg-foreground/90 border-foreground",
        variant === "soft" &&
          "bg-primary/10 text-primary hover:bg-primary/15 border-transparent",
        variant === "ghost" && "dark:border-border dark:bg-card dark:border",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {iconRight}
    </Button>
  );
}
