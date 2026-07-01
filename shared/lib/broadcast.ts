const CHANNEL_NAME = "qumra-pos-updates";

export const notifyDataChanged = () => {
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ type: "DATA_CHANGED", timestamp: Date.now() });
    channel.close();
  } catch {
    /* BroadcastChannel not supported — ignore */
  }
};

export const onDataChanged = (callback: () => void) => {
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.type === "DATA_CHANGED") callback();
    };
    return () => channel.close();
  } catch {
    return () => {};
  }
};
