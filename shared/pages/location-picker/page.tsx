import { Icons } from "@qumra/shared/components/custom/Icons";
import { LocationsList } from "./_components/LocationsList";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { cn } from "@qumra/shared/lib/utils/cn";

export default function LocationPickerPage() {
  const setLocation = useAuth((s) => s.setLocation);
  const signOut = useAuth((s) => s.signOut);
  const user = useAuth((s) => s.user);
  const app = useAuth((s) => s.app);
  const isOnline = useNetworkStatus();

  return (
    <div
      dir="rtl"
      className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
    >
      <div className="anim-fade bg-card flex max-h-[90vh] w-full max-w-[460px] flex-col rounded-[22px] shadow-2xl">
        <div className="shrink-0 px-7 pt-8 pb-4">
          <div className="mb-5 text-center">
            <div className="bg-primary/10 text-primary mb-3 inline-flex size-14 items-center justify-center rounded-2xl">
              <Icons.MapPin size={26} />
            </div>
            <h1 className="text-foreground m-0 mb-1.5 text-xl font-bold">
              اختر موقع البيع
            </h1>
            <p className="text-muted-foreground m-0 text-xs leading-relaxed">
              هذا الجهاز هيشتغل من الموقع اللي تختاره. تقدر تغيّره من الشريط الجانبي.
            </p>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <LocationsList selectedId={null} onSelect={(loc) => setLocation(loc._id)} />
        </div>

        <div className="border-border text-muted-foreground flex shrink-0 items-center justify-between border-t px-7 py-3.5 text-[11px]">
          <span>
            {user?.name ?? "الكاشير"} · {app}
          </span>
          <button
            onClick={() => {
              if (isOnline && confirm("تسجيل خروج؟")) signOut();
            }}
            className={cn(
              "focus-ring hover:bg-accent hover:text-foreground rounded-md p-1 text-[11px]",
              !isOnline && "pointer-events-none opacity-40",
            )}
          >
            تسجيل خروج
          </button>
        </div>
      </div>
    </div>
  );
}
