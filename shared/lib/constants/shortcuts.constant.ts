export interface ShortcutDef {
  keys: string;
  descKey: string;
}

export interface ShortcutGroup {
  titleKey: string;
  shortcuts: ShortcutDef[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    titleKey: "settings.shortcuts.groupPos",
    shortcuts: [
      { keys: "F1 – F8", descKey: "settings.shortcuts.navigateCategories" },
      { keys: "F9", descKey: "settings.shortcuts.openPayment" },
      { keys: "/", descKey: "settings.shortcuts.focusSearch" },
      { keys: "F2", descKey: "settings.shortcuts.addCustomer" },
      { keys: "F4", descKey: "settings.shortcuts.applyDiscount" },
      { keys: "Esc", descKey: "settings.shortcuts.closeWindows" },
      { keys: "Ctrl + P", descKey: "settings.shortcuts.parkInvoice" },
      { keys: "Ctrl + N", descKey: "settings.shortcuts.newSale" },
      { keys: "Ctrl + R", descKey: "settings.shortcuts.returnLast" },
    ],
  },
  {
    titleKey: "settings.shortcuts.groupKeypad",
    shortcuts: [
      { keys: "0 – 9", descKey: "settings.shortcuts.enterDigits" },
      { keys: ". (Dot)", descKey: "settings.shortcuts.decimalPoint" },
      { keys: "Enter", descKey: "settings.shortcuts.confirmAmount" },
      { keys: "Backspace", descKey: "settings.shortcuts.correctAmount" },
    ],
  },
  {
    titleKey: "settings.shortcuts.groupGeneral",
    shortcuts: [
      { keys: "Enter", descKey: "settings.shortcuts.confirmValue" },
      { keys: "Esc", descKey: "settings.shortcuts.dismissModal" },
    ],
  },
];
