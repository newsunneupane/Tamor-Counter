"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { memo, useCallback, useState } from "react";
import {
  containsCurrent,
  isCurrent,
  isGroup,
  type NavEntry,
  type NavGroup,
  type NavLink,
} from "./navigation";

const ROW = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100";
const LINK = `${ROW} aria-[current=page]:bg-emerald-50 aria-[current=page]:font-medium aria-[current=page]:text-emerald-800`;

const SidebarLink = memo(function SidebarLink({
  link: { href, label, icon: Icon },
  pathname,
}: {
  link: NavLink;
  pathname: string;
}) {
  return (
    <Link href={href} aria-current={isCurrent(href, pathname) ? "page" : undefined} className={LINK}>
      <Icon aria-hidden className="size-4" />
      {label}
    </Link>
  );
});

const SidebarGroup = memo(function SidebarGroup({
  group,
  pathname,
}: {
  group: NavGroup;
  pathname: string;
}) {
  // Open while one of its pages is showing, until the user chooses otherwise
  const [choice, setChoice] = useState<boolean | null>(null);
  const isOpen = choice ?? containsCurrent(group, pathname);
  const toggle = useCallback(() => setChoice(!isOpen), [isOpen]);
  const Icon = group.icon;

  return (
    <div>
      <button type="button" onClick={toggle} aria-expanded={isOpen} className={ROW}>
        <Icon aria-hidden className="size-4" />
        {group.label}
        <ChevronDown aria-hidden className={`ml-auto size-4 transition ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className="mt-1 ml-5 space-y-1 border-l border-slate-200 pl-2">
          {group.links.map((link) => (
            <SidebarLink key={link.href} link={link} pathname={pathname} />
          ))}
        </div>
      )}
    </div>
  );
});

export const SidebarNav = memo(function SidebarNav({
  entries,
  pathname,
}: {
  entries: readonly NavEntry[];
  pathname: string;
}) {
  return (
    <nav className="mt-6 min-h-0 flex-1 space-y-1 overflow-y-auto">
      {entries.map((entry) =>
        isGroup(entry) ? (
          <SidebarGroup key={entry.label} group={entry} pathname={pathname} />
        ) : (
          <SidebarLink key={entry.href} link={entry} pathname={pathname} />
        ),
      )}
    </nav>
  );
});
