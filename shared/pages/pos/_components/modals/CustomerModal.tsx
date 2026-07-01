import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { useCustomers } from "@qumra/shared/hooks/useCustomers";
import { useCountries } from "@qumra/shared/hooks/useCountries";
import { createCustomer } from "@qumra/shared/lib/apis/customer.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";
import { useHasScope } from "@qumra/shared/lib/utils/pos-permission";
import type { Customer } from "@qumra/shared/lib/types";
import type { DbCustomer } from "@qumra/shared/lib/db/types";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@qumra/shared/components/ui/select";
import { cn } from "@qumra/shared/lib/utils/cn";
import { getDefaultCountryId } from "@qumra/shared/lib/db/app";

interface CustomerModalProps {
  open: boolean;
  onClose: () => void;
  onPick: (c: Customer) => void;
}

type Mode = "list" | "add";

async function saveCustomer(input: {
  fullname: string;
  phone?: string;
  country?: string;
}): Promise<Customer> {
  const localId = `local_cust_${Date.now()}`;
  const now = new Date().toISOString();

  if (navigator.onLine) {
    try {
      const res = await createCustomer(input, AbortSignal.timeout(API_TIMEOUT));
      if (res.success && res.data) {
        await db.customers.put({
          ...res.data,
          syncedAt: now,
        } as unknown as DbCustomer);
        return {
          _id: res.data._id,
          orderCount: res.data.orderCount ?? 0,
          account: res.data.account,
        } as Customer;
      }
    } catch {
      /* API failed — fall through to local save + enqueue */
    }
  }

  /* Offline or API failure: save locally and enqueue for sync */
  const localCustomer: Customer = {
    _id: localId,
    orderCount: 0,
    account: {
      _id: localId,
      fullname: input.fullname,
      phone: input.phone ?? undefined,
      email: undefined,
    },
  };

  await db.customers.put({
    _id: localId,
    account: {
      _id: localId,
      fullname: input.fullname,
      phone: input.phone ?? undefined,
      email: undefined,
    },
    orderCount: 0,
    syncedAt: now,
  });

  await enqueueMutation(
    "createCustomer",
    "customer",
    localId,
    input as unknown as Record<string, unknown>,
  );

  return localCustomer;
}

export function CustomerModal({ open, onClose, onPick }: CustomerModalProps) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("list");
  const { data, isLoading } = useCustomers(q);

  const close = () => {
    setQ("");
    setMode("list");
    onClose();
  };

  return (
    <Modal open={open} onClose={close} width={460}>
      <div className="p-5 sm:p-6">
        <div className="mb-3.5 flex items-center gap-2.5">
          {mode === "add" && (
            <button
              onClick={() => setMode("list")}
              className="focus-ring text-muted-foreground hover:bg-accent rounded-md p-1"
              title={t("common.back")}
            >
              <Icons.Chevron size={18} className="rotate-180" />
            </button>
          )}
          <Icons.User size={22} className="text-primary" />
          <div className="text-foreground text-base font-semibold">
            {mode === "list"
              ? t("pos.customer.selectCustomer")
              : t("pos.customer.addCustomer")}
          </div>
          <div className="flex-1" />
          <button
            onClick={close}
            className="focus-ring text-muted-foreground hover:bg-accent rounded-md p-1"
          >
            <Icons.Close size={18} />
          </button>
        </div>

        {mode === "list" ? (
          <ListMode
            q={q}
            setQ={setQ}
            list={data ?? []}
            loading={isLoading}
            onPick={(c) => {
              onPick(c);
              close();
            }}
            onAddNew={() => setMode("add")}
          />
        ) : (
          <AddMode
            initialName={q && !/^\+?\d+$/.test(q) ? q : ""}
            initialPhone={q && /^\+?\d+$/.test(q) ? q : ""}
            onCancel={() => setMode("list")}
            onCreate={async (input) => {
              const created = await saveCustomer(input);
              onPick(created);
              close();
            }}
          />
        )}
      </div>
    </Modal>
  );
}

interface ListModeProps {
  q: string;
  setQ: (v: string) => void;
  list: Customer[];
  loading: boolean;
  onPick: (c: Customer) => void;
  onAddNew: () => void;
}

function ListMode({ q, setQ, list, loading, onPick, onAddNew }: ListModeProps) {
  const { t } = useTranslation();
  const canWriteCustomers = useHasScope("customers.write");
  return (
    <>
      <div className="relative mb-3.5">
        <Icons.Search
          size={16}
          className="text-muted-foreground absolute end-3.5 top-1/2 -translate-y-1/2"
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("pos.customer.searchPlaceholder")}
          className="focus-ring border-border bg-muted text-foreground w-full rounded-xl border py-3 ps-3.5 pe-10 text-sm outline-none"
        />
      </div>

      <div className="flex max-h-[320px] min-h-[80px] flex-col gap-1.5 overflow-y-auto">
        {loading && list.length === 0 ? (
          <div className="text-muted-foreground py-8 text-center">
            <div className="loader mx-auto mb-2" />
            <div className="text-xs">{t("pos.customer.searching")}</div>
          </div>
        ) : list.length === 0 ? (
          <div className="text-muted-foreground px-3 py-6 text-center text-xs">
            {q ? t("pos.customer.noResults") : t("pos.customer.noCustomers")}
          </div>
        ) : (
          list.map((c) => {
            const name = c.account?.fullname ?? t("pos.ticket.unnamed");
            const phone = c.account?.phone ?? "";
            const visits = c.orderCount ?? 0;
            return (
              <button
                key={c._id}
                onClick={() => onPick(c)}
                className="focus-ring border-border bg-card hover:bg-accent flex items-center gap-3 rounded-xl border p-3 text-start transition-colors"
              >
                <div className="bg-primary/10 text-primary grid size-[38px] place-items-center rounded-full text-sm font-semibold">
                  {name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-foreground truncate text-sm font-medium">
                    {name}
                  </div>
                  <div className="mono text-muted-foreground text-[11px]">
                    {phone || "—"}
                  </div>
                </div>
                <div className="text-muted-foreground text-end text-[11px]">
                  <div className="tabular">
                    {t("pos.customer.visitsCount", { count: visits })}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {canWriteCustomers && (
        <Btn
          variant="soft"
          full
          size="md"
          icon={<Icons.Plus size={16} />}
          style={{ marginTop: 12 }}
          onClick={onAddNew}
        >
          {t("pos.customer.addCustomer")}
        </Btn>
      )}
    </>
  );
}

interface AddModeProps {
  initialName: string;
  initialPhone: string;
  onCancel: () => void;
  onCreate: (input: {
    fullname: string;
    phone?: string;
    country?: string;
  }) => Promise<void>;
}

function AddMode({ initialName, initialPhone, onCancel, onCreate }: AddModeProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [countryId, setCountryId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data: countries, isLoading: countriesLoading } = useCountries();
  const selectedCountry = countries?.find((c) => c._id === countryId);

  useEffect(() => {
    if (!countries?.length || countryId) return;
    const defaultId = getDefaultCountryId();
    const target = defaultId
      ? countries.find((c) => c._id === defaultId)
      : countries.find((c) => c.code === "EG");
    if (target)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCountryId(target._id);
  }, [countries, countryId]);

  const phoneDigitsOnly = phone.replace(/\D/g, "");

  const validatePhone = (): string | null => {
    if (!phone.trim()) return null;
    if (!phoneDigitsOnly) return t("pos.customer.phoneDigitsOnly");
    if (phoneDigitsOnly.length < 7 || phoneDigitsOnly.length > 15)
      return t("pos.customer.phoneInvalid");
    return null;
  };

  const phoneError = validatePhone();

  const submit = async () => {
    if (!name.trim()) {
      setErr(t("pos.customer.nameRequired"));
      return;
    }
    const pErr = validatePhone();
    if (pErr) {
      setErr(pErr);
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      await onCreate({
        fullname: name.trim(),
        phone: phone.trim() || undefined,
        country: countryId || undefined,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("pos.customer.addFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Field label={t("pos.customer.fullName")} required>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("pos.customer.nameExample")}
          className="focus-ring border-border bg-card text-foreground rounded-lg border px-3 py-2.5 text-sm outline-none"
        />
      </Field>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="phone-input" className="text-foreground text-xs font-medium">
          {t("pos.customer.phone")}
        </label>
        <div className="relative w-full" dir="ltr">
          <input
            id="phone-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("pos.customer.phoneExample")}
            dir="ltr"
            className={cn(
              "focus-ring mono bg-card text-foreground w-full rounded-lg border px-3 py-2.5 ps-[88px] pe-3 text-sm transition-all outline-none focus:ring-2",
              phoneError
                ? "border-destructive focus:border-destructive focus:ring-destructive/15"
                : "border-border focus:border-primary focus:ring-primary/15",
            )}
          />
          <div
            className="absolute start-2 end-auto top-1/2"
            style={{ transform: "translateY(-50%)" }}
          >
            <Select
              value={countryId}
              onValueChange={setCountryId}
              disabled={countriesLoading}
            >
              <SelectTrigger className="focus-ring text-foreground h-auto border-0 bg-transparent p-0 text-sm outline-none focus:ring-0 focus:ring-offset-0">
                <div className="text-foreground flex items-center gap-1">
                  {selectedCountry?.image?.imageUrl ? (
                    <img
                      src={selectedCountry.image.imageUrl}
                      alt=""
                      className="h-4 w-6 rounded object-cover"
                    />
                  ) : (
                    <span className="bg-muted size-4 rounded" />
                  )}
                  <span className="tabular text-muted-foreground">
                    {selectedCountry?.phonekey ? `(${selectedCountry.phonekey})` : "(20)"}
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent className="max-h-60" dir="ltr">
                {countries?.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    <span className="flex items-center gap-2">
                      {c.image?.imageUrl && (
                        <img
                          src={c.image.imageUrl}
                          alt={c.name ?? ""}
                          className="h-4 w-6 rounded object-cover"
                        />
                      )}
                      <span>{c.name}</span>
                      {c.phonekey && (
                        <span className="text-muted-foreground">({c.phonekey})</span>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {phoneError && <div className="text-destructive text-xs">{phoneError}</div>}
      </div>

      {err && (
        <div className="border-destructive/40 bg-destructive/10 text-destructive rounded-lg border px-2.5 py-2 text-xs">
          {err}
        </div>
      )}

      <div className="mt-1 flex gap-2">
        <Btn variant="default" size="md" onClick={onCancel}>
          {t("common.cancel")}
        </Btn>
        <Btn
          variant="primary"
          size="md"
          full
          disabled={submitting || !name.trim()}
          onClick={submit}
        >
          {submitting ? t("pos.customer.saving") : t("pos.customer.saveAndLink")}
        </Btn>
      </div>
    </div>
  );
}

interface FieldProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}

function Field({ label, required, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-foreground text-xs font-medium">
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </span>
      {children}
    </label>
  );
}
