// Mirrors the role checks in the database. The database is the real
// guard; this file only decides which menus and buttons to show.

export type Role = "owner" | "manager" | "purchase" | "sales" | "inventory";

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  purchase: "Purchase staff",
  sales: "Sales staff",
  inventory: "Inventory staff",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: "Everything, including employee logins",
  manager: "Everything except employee logins; approves and reverses entries",
  purchase: "Purchases, returns to suppliers, suppliers, purchase prices",
  sales: "Sales, customer returns, customers, opening boxes",
  inventory: "Opening boxes, damage and stock-count requests",
};

const RULES = {
  manageProducts: ["manager"],
  sell: ["manager", "sales"],
  purchase: ["manager", "purchase"],
  viewPurchases: ["manager", "purchase"],
  viewCosts: ["manager", "purchase"],
  openBox: ["manager", "sales", "inventory"],
  customerReturn: ["manager", "sales"],
  supplierReturn: ["manager", "purchase"],
  requestAdjustment: ["manager", "inventory"],
  approve: ["manager"],
  reverse: ["manager"],
  reports: ["manager"],
  activity: ["manager"],
  manageCustomers: ["manager", "sales"],
  manageSuppliers: ["manager", "purchase"],
  users: [] as Role[],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof RULES;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === "owner") return true;
  return (RULES[permission] as Role[]).includes(role);
}

export function canReturn(role: Role | null | undefined) {
  return can(role, "customerReturn") || can(role, "supplierReturn");
}
