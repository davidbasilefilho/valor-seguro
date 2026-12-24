import {
  IconCloudCheck,
  IconCloudOff,
  IconDeviceMobile,
  IconGauge,
  IconLayoutDashboard,
  IconList,
  IconLoader2,
  IconPlus,
  IconTags,
  IconUserCircle,
} from "@tabler/icons-react";
import { Link, Outlet } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { Activity, useEffect } from "react";

import { buttonClass } from "../components/ui/button";
import { adoptGuestData } from "../data/account";
import { useSpace } from "../data/hooks";
import type { Status } from "../data/space";
import { Brand } from "../ui/brand";
import { focusQuickEntry, QuickEntryBar } from "./quick-entry-bar";
import { TransactionEditor } from "./transaction-editor";

const PAGES = [
  { to: "/painel", label: "Painel", icon: IconLayoutDashboard },
  { to: "/lancamentos", label: "Lançamentos", icon: IconList },
  { to: "/orcamentos", label: "Orçamentos", icon: IconGauge },
  { to: "/rotulos", label: "Rótulos", icon: IconTags },
] as const;

const STATUS: Record<Status, { label: string; icon: typeof IconCloudCheck }> = {
  local: { label: "Só neste aparelho", icon: IconDeviceMobile },
  connecting: { label: "Atualizando", icon: IconLoader2 },
  synced: { label: "Em dia", icon: IconCloudCheck },
  offline: { label: "Sem internet", icon: IconCloudOff },
  expired: { label: "Sessão encerrada", icon: IconCloudOff },
};

function SyncStatus() {
  const space = useSpace();
  const status = useSelector(space.status, (state) => state);
  const pending = useSelector(space.pending, (state) => state);
  const { label, icon: Icon } = STATUS[status];
  const waiting = status === "offline" && pending > 0 ? `${pending} para enviar` : label;
  return (
    <Link
      to="/conta"
      className="inline-flex h-10 items-center gap-2 rounded-md px-2.5 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
      <output className="inline-flex items-center gap-1.5">
        <Icon aria-hidden className="size-4.5" />
        <span className="sr-only sm:not-sr-only">{waiting}</span>
      </output>
      <IconUserCircle aria-hidden className="size-6 text-foreground" stroke={1.6} />
      <span className="sr-only">Conta</span>
    </Link>
  );
}

function ExpiredNotice() {
  const status = useSelector(useSpace().status, (state) => state);
  return (
    <Activity mode={status === "expired" ? "visible" : "hidden"}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-realce bg-realce/20 px-4 py-3">
        <p className="text-sm">
          Sua sessão terminou. O que você lançar fica guardado aqui e sobe quando você entrar de novo.
        </p>
        <Link to="/entrar" className={buttonClass({ size: "sm", className: "px-4" })}>
          Entrar
        </Link>
      </div>
    </Activity>
  );
}

export function AppLayout() {
  const space = useSpace();
  useEffect(() => {
    void adoptGuestData(space);
  }, [space]);
  return (
    <div className="min-h-dvh pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-16">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Pular para o conteúdo
      </a>
      <header className="mx-auto flex h-16 max-w-5xl items-center gap-6 px-4 md:px-6">
        <Link
          to="/painel"
          aria-label="Valor Seguro, painel"
          className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Brand />
        </Link>
        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex gap-1">
            {PAGES.map(({ to, label }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="relative inline-flex h-10 items-center rounded-md px-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-primary">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto">
          <SyncStatus />
        </div>
      </header>
      <QuickEntryBar />
      <main id="conteudo" tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-6 outline-none md:px-6 md:pt-8">
        <ExpiredNotice />
        <Outlet />
      </main>
      <TabBar />
      <TransactionEditor />
    </div>
  );
}

function TabBar() {
  const tab = ({ to, label, icon: Icon }: (typeof PAGES)[number]) => (
    <li key={to} className="flex-1">
      <Link
        to={to}
        className="flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] text-muted-foreground outline-none focus-visible:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-primary">
        <Icon aria-hidden className="size-6" stroke={1.7} />
        {label}
      </Link>
    </li>
  );
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto flex max-w-lg items-center px-1">
        {PAGES.slice(0, 2).map(tab)}
        <li className="px-2">
          <button
            type="button"
            onClick={focusQuickEntry}
            aria-label="Lançar"
            className="grid size-13 place-items-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95">
            <IconPlus aria-hidden className="size-6" />
          </button>
        </li>
        {PAGES.slice(2).map(tab)}
      </ul>
    </nav>
  );
}
