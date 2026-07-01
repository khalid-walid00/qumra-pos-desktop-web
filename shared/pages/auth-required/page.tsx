import { useEffect, useRef } from "react";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { ACCOUNTS_URL } from "@qumra/shared/lib/constants/api.constant";

export default function AuthRequiredPage() {
  const token = useAuth((s) => s.token);
  const redirected = useRef(false);

  useEffect(() => {
    if (token) return;
    if (redirected.current) return;
    redirected.current = true;

    const url = `${ACCOUNTS_URL}/auth/login?client=POS_DASHBOARD`;

    const fallback = setTimeout(() => {
      window.location.replace(url);
    }, 2000);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(() => {
        clearTimeout(fallback);
        window.location.replace(url);
      });
    }
  }, [token]);

  return null;
}
