import { useState } from "react";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useStores } from "@qumra/shared/hooks/useStores";
import type { Store } from "@qumra/shared/lib/apis/shift.api";

export default function StorePickerPage() {
  const [search, setSearch] = useState("");
  const setAuth = useAuth((s) => s.setAuth);
  const signOut = useAuth((s) => s.signOut);
  const user = useAuth((s) => s.user);

  const { data: stores, isPending, error, refetch } = useStores();

  const handleSelect = (store: Store) => {
    if (!store.subdomain) return;
    setAuth({ app: store.subdomain });
  };

  const filtered = (stores ?? []).filter(
    (s) =>
      !search ||
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.subdomain?.toLowerCase().includes(search.toLowerCase()),
  );

  if (isPending) {
    return (
      <div
        dir="rtl"
        className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
      >
        <div className="text-muted-foreground text-center text-sm">
          <div className="loader mx-auto mb-3" />
          جارٍ تحميل المتاجر…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        dir="rtl"
        className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
      >
        <div className="bg-card w-full max-w-[400px] rounded-2xl p-6 text-center shadow-xl">
          <div className="text-destructive mb-2 text-[13px]">تعذّر تحميل المتاجر</div>
          <div className="text-muted-foreground mb-4 text-[11px]">{error.message}</div>
          <div className="flex flex-col gap-2">
            <Btn
              variant="default"
              size="sm"
              icon={<Icons.Refresh size={14} />}
              onClick={() => void refetch()}
            >
              إعادة المحاولة
            </Btn>
            <Btn variant="ghost" size="sm" onClick={() => signOut()}>
              تسجيل خروج
            </Btn>
          </div>
        </div>
      </div>
    );
  }

  if (!stores || stores.length === 0) {
    return (
      <div
        dir="rtl"
        className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
      >
        <div className="bg-card w-full max-w-[400px] rounded-2xl p-6 text-center shadow-xl">
          <div className="text-muted-foreground mb-1 text-[13px] font-semibold">
            لا توجد متاجر متاحة لهذا الحساب.
          </div>
          <div className="text-muted-foreground/60 mb-5 text-[11px]">
            قد يكون المتجر غير مفعّل أو الحساب لا يملك صلاحية الوصول.
          </div>
          <div className="flex flex-col gap-2">
            <Btn
              variant="default"
              size="sm"
              icon={<Icons.Refresh size={14} />}
              onClick={() => void refetch()}
            >
              إعادة المحاولة
            </Btn>
            <Btn variant="ghost" size="sm" onClick={() => signOut()}>
              تسجيل خروج
            </Btn>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
    >
      <div className="anim-fade bg-card flex max-h-[90vh] w-full max-w-[460px] flex-col rounded-[22px] shadow-2xl">
        <div className="shrink-0 px-7 pt-8 pb-4">
          <div className="mb-5 text-center">
            <div className="bg-primary/10 text-primary mb-3 inline-flex size-14 items-center justify-center rounded-2xl">
              <Icons.Layers size={26} />
            </div>
            <h1 className="text-foreground m-0 mb-1.5 text-xl font-bold">اختر المتجر</h1>
            <p className="text-muted-foreground m-0 text-xs leading-relaxed">
              اختر المتجر اللي تبي تشتغل عليه. تقدر تغيّره من الشريط الجانبي.
            </p>
          </div>

          <div className="border-border focus-within:border-primary flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors">
            <Icons.Search size={16} className="text-muted-foreground shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن متجر…"
              className="placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="text-muted-foreground hover:text-foreground"
              >
                <Icons.Close size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          <div className="flex flex-col gap-1.5">
            {filtered.length === 0 ? (
              <div className="text-muted-foreground py-8 text-center text-[13px]">
                لا توجد متاجر تطابق البحث
              </div>
            ) : (
              filtered.map((store) => (
                <button
                  key={store._id}
                  onClick={() => handleSelect(store)}
                  className="focus-ring border-border bg-card hover:bg-accent flex items-center gap-3 rounded-xl border p-3 text-start transition-colors"
                >
                  {store.logo?.fileUrl ? (
                    <img
                      src={store.logo.fileUrl}
                      alt=""
                      className="size-9 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-lg">
                      <Icons.Layers size={18} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-[13px] font-semibold">
                      {store.name}
                    </span>
                    {store.subdomain && (
                      <span className="text-muted-foreground mt-0.5 block truncate text-[11px]">
                        {store.subdomain}.qumra.cloud
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground">
                    <Icons.ArrowLeft size={18} />
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="border-border text-muted-foreground flex shrink-0 items-center justify-between border-t px-7 py-3.5 text-[11px]">
          <span>{user?.name ?? "الكاشير"}</span>
          <button
            onClick={() => {
              if (confirm("تسجيل خروج؟")) signOut();
            }}
            className="focus-ring hover:bg-accent hover:text-foreground rounded-md p-1 text-[11px]"
          >
            تسجيل خروج
          </button>
        </div>
      </div>
    </div>
  );
}
