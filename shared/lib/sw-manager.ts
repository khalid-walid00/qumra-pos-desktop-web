const UPDATE_INTERVAL = 30 * 60 * 1000;

export function setupSW() {
  if (!("serviceWorker" in navigator)) {
    startVersionPolling();
    return;
  }

  navigator.serviceWorker.ready
    .then((reg) => {
      scheduleUpdateCheck(reg);
    })
    .catch(() => startVersionPolling());

  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

let currentVersion: string | null = null;

async function checkVersion() {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`);
    if (!res.ok) return;
    const data = await res.json();
    const v = data.version as string;
    if (!currentVersion) {
      currentVersion = v;
      return;
    }
    if (v !== currentVersion) {
      window.location.reload();
    }
  } catch {}
}

function startVersionPolling() {
  checkVersion();
  setInterval(checkVersion, UPDATE_INTERVAL);
}

function scheduleUpdateCheck(reg: ServiceWorkerRegistration) {
  reg.update().catch(() => {});
  setInterval(() => reg.update().catch(() => {}), UPDATE_INTERVAL);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      reg.update().catch(() => {});
    }
  });
}
