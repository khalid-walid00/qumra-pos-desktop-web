import { useEffect, useState } from "react";
import { onDataChanged } from "@qumra/shared/lib/broadcast";

export function useBroadcastTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => onDataChanged(() => setTick((t) => t + 1)), []);
  return tick;
}
