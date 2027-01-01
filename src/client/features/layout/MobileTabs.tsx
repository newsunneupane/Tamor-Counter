"use client";

import Link from "next/link";
import { memo, useCallback, useState } from "react";
import { Dialog } from "@/client/components/ui/Dialog";
import {
  containsCurrent,
  isCurrent,
  isGroup,
  type NavEntry,
  type NavGroup,
} from "./navigation";

const TAB =
  "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs text-slate-500 aria-[current=page]:font-medium aria-[current=page]:text-emerald-700";

const GroupTab = memo(function GroupTab({ group, pathname }: { group: NavGroup; pathname: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const Icon = group.icon;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-current={containsCurrent(group, pathname) ? "page" : undefined}
        className={TAB}
      >
        <Icon aria-hidden className="size-5" />
        {group.label}
      </button>
      {isOpen && (
        <Dialog title={group.label} onClose={close}>
          <ul className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {group.links.map(({ href, label, icon: LinkIcon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={isCurrent(href, pathname) ? "page" : undefined}
                  className="flex min-h-12 items-center gap-3 rounded-lg px-3 hover:bg-slate-100 aria-[current=page]:bg-emerald-50 aria-[current=page]:text-emerald-800"
                >
                  <LinkIcon aria-hidden className="size-5" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
});

export const MobileTabs = memo(function MobileTabs({
  entries,
  pathname,
}: {
  entries: readonly NavEntry[];
  pathname: string;
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {entries.map((entry) => {
        if (isGroup(entry)) {
          return <GroupTab key={entry.label} group={entry} pathname={pathname} />;
        }
        const { href, label, icon: Icon } = entry;
        return (
          <Link key={href} href={href} aria-current={isCurrent(href, pathname) ? "page" : undefined} className={TAB}>
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
});
