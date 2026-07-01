import type { CSSProperties, SVGProps } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Banknote,
  Barcode,
  CreditCard,
  ShoppingCart,
  HandCoins,
  Check,
  ChevronDown,
  X,
  Percent,
  Archive,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  Keyboard,
  Layers,
  Lock,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  StickyNote,
  Pause,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Split,
  Trash2,
  Undo2,
  User,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: number;
  style?: CSSProperties;
}

function wrap(LucideComp: LucideIcon, ltrFlip = false) {
  const C = ({ size = 20, strokeWidth = 1.6, ...rest }: IconProps) => (
    <LucideComp
      size={size}
      strokeWidth={strokeWidth as number}
      {...rest}
      className={
        ltrFlip ? `ltr-flip${rest.className ? " " + rest.className : ""}` : rest.className
      }
    />
  );
  C.displayName = `Icon(${LucideComp.displayName ?? "icon"})`;
  return C;
}

/**
 * Legacy Icons object — Lucide-backed mapping of names used across the app.
 * Prefer importing directly from `lucide-react` in new code.
 */
export const Icons = {
  ArrowDown: wrap(ArrowDown),
  ArrowLeft: wrap(ArrowLeft, true),
  ArrowRight: wrap(ArrowRight, true),
  ArrowUp: wrap(ArrowUp),
  Bank: wrap(Banknote),
  Barcode: wrap(Barcode),
  Card: wrap(CreditCard),
  Cart: wrap(ShoppingCart),
  Cash: wrap(HandCoins),
  Check: wrap(Check),
  Chevron: wrap(ChevronDown),
  Close: wrap(X),
  Discount: wrap(Percent),
  Drawer: wrap(Archive),
  External: wrap(ExternalLink),
  Eye: wrap(Eye),
  EyeOff: wrap(EyeOff),
  Grid: wrap(LayoutGrid),
  Keyboard: wrap(Keyboard),
  Layers: wrap(Layers),
  Lock: wrap(Lock),
  MapPin: wrap(MapPin),
  Maximize: wrap(Maximize),
  Minimize: wrap(Minimize),
  Minus: wrap(Minus),
  Note: wrap(StickyNote),
  Pause: wrap(Pause),
  Phone: wrap(Phone),
  Plus: wrap(Plus),
  Printer: wrap(Printer),
  Receipt: wrap(Receipt),
  Refresh: wrap(RefreshCw),
  Search: wrap(Search),
  Settings: wrap(Settings),
  Split: wrap(Split),
  Trash: wrap(Trash2),
  Undo: wrap(Undo2),
  User: wrap(User),
  Wifi: wrap(Wifi),
  WifiOff: wrap(WifiOff),
};
