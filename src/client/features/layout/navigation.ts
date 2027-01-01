import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  Contact,
  History,
  LayoutDashboard,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/shared/constants";

export interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly Role[];
}

export interface NavGroup {
  label: string;
  icon: LucideIcon;
  links: readonly NavLink[];
}

export type NavEntry = NavLink | NavGroup;

const EVERYONE = ["ADMIN", "CASHIER"] as const;
const ADMIN_ONLY = ["ADMIN"] as const;

const NAVIGATION: readonly NavEntry[] = [
  { href: "/daybook", label: "Daybook", icon: BookOpen, roles: ADMIN_ONLY },
  {
    label: "Counter",
    icon: Store,
    links: [
      { href: "/counter", label: "New sale", icon: ShoppingCart, roles: EVERYONE },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ADMIN_ONLY },
      { href: "/sales", label: "Sales", icon: Receipt, roles: EVERYONE },
      { href: "/customers", label: "Customers", icon: Contact, roles: EVERYONE },
      { href: "/expenses", label: "Expenses", icon: Wallet, roles: EVERYONE },
      { href: "/products", label: "Products", icon: Package, roles: ADMIN_ONLY },
      { href: "/inventory", label: "Stock history", icon: History, roles: ADMIN_ONLY },
      { href: "/calendar", label: "Calendar", icon: CalendarDays, roles: EVERYONE },
      { href: "/reports", label: "Reports", icon: ChartColumn, roles: ADMIN_ONLY },
      { href: "/audit", label: "Audit log", icon: ShieldCheck, roles: ADMIN_ONLY },
    ],
  },
  { href: "/users", label: "Users", icon: Users, roles: ADMIN_ONLY },
];

export const isGroup = (entry: NavEntry): entry is NavGroup => "links" in entry;

/** The entries a role may open; a group with nothing left in it is dropped. */
export function navigationFor(role: Role): NavEntry[] {
  const allowed = (link: NavLink) => link.roles.includes(role);
  return NAVIGATION.flatMap((entry): NavEntry[] => {
    if (!isGroup(entry)) return allowed(entry) ? [entry] : [];
    const links = entry.links.filter(allowed);
    return links.length ? [{ ...entry, links }] : [];
  });
}

/** A section stays highlighted on the pages under it. */
export const isCurrent = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export const containsCurrent = (group: NavGroup, pathname: string) =>
  group.links.some((link) => isCurrent(link.href, pathname));
