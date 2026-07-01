export type PageId = "pos" | "invoices" | "shift" | "settings";

export interface TweakState {
  layout: "ticket-left" | "ticket-right";
  density: "comfortable" | "compact";
  tileStyle: "image" | "minimal";
  showShortcuts: boolean;
  showDrawerStatus: boolean;
}
