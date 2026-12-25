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
import { useHotkey } from "@tanstack/react-hotkeys";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { Activity, useEffect } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { adoptGuestData } from "../data/account";
import { useSpace } from "../data/hooks";
import type { Status } from "../data/space";
import { Brand } from "../ui/brand";
import { focusQuickEntry, QuickEntryBar } from "./quick-entry-bar";
import { newTransaction } from "./stores";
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
      className={buttonClass({
        variant: "faixa",
        className: "-mr-3 border-transparent px-3 text-faixa-texto/85 hover:text-faixa-texto",
      })}>
      <output className="inline-flex items-center gap-1.5">
        <Icon aria-hidden className="size-4.5" />
        <span className="sr-only sm:not-sr-only">{waiting}</span>
      </output>
      <IconUserCircle aria-hidden className="size-6 text-faixa-texto" stroke={1.6} />
      <span className="sr-only">Conta</span>
    </Link>
  );
}

function ExpiredNotice() {
  const status = useSelector(useSpace().status, (state) => state);
  return (
    <Activity mode={status === "expired" ? "visible" : "hidden"}>
      <div className="bg-realce text-[oklch(0.27_0.045_220)]">
        <div className="folha flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="text-sm">
            Sua sessão terminou. O que você lançar fica guardado aqui e sobe quando você entrar de novo.
          </p>
          <Link to="/entrar" className={buttonClass({ size: "sm" })}>
            Entrar
          </Link>
        </div>
      </div>
    </Activity>
  );
}

export function AppLayout() {
  const space = useSpace();
  // Conta, orçamentos e rótulos cuidam de outra coisa: lá a barra vira um botão.
  const phrase = useLocation({ select: ({ pathname }) => pathname === "/painel" || pathname === "/lancamentos" });
  useHotkey("Shift+N", () => newTransaction());
  useHotkey("N", () => (phrase ? focusQuickEntry() : newTransaction()));
  useEffect(() => {
    void adoptGuestData(space);
  }, [space]);
  useEffect(() => {
    // O iPhone põe o teclado por cima da página sem avisar o CSS: os painéis de baixo sobem por esta medida.
    const view = window.visualViewport;
    const measure = () => {
      const covered = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
      document.documentElement.style.setProperty("--teclado", `${view?.scale === 1 ? Math.round(covered) : 0}px`);
    };
    view?.addEventListener("resize", measure);
    view?.addEventListener("scroll", measure);
    return () => {
      view?.removeEventListener("resize", measure);
      view?.removeEventListener("scroll", measure);
    };
  }, []);
  return (
    <div className="min-h-dvh pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-16">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Pular para o conteúdo
      </a>
      <header className="bg-faixa text-faixa-texto">
        <div className="folha flex h-16 items-center gap-6">
          <Link
            to="/"
            aria-label="Valor Seguro, página inicial"
            className="flex min-h-11 items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-faixa-foco">
            <Brand />
          </Link>
          <nav aria-label="Principal" className="hidden md:block">
            <ul className="flex gap-1">
              {PAGES.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className={buttonClass({
                      variant: "faixa",
                      className:
                        "relative border-transparent px-3 text-faixa-texto/80 hover:text-faixa-texto aria-[current=page]:font-semibold aria-[current=page]:text-faixa-texto",
                    })}>
                    {({ isActive }) => (
                      <>
                        {label}
                        <Activity mode={isActive ? "visible" : "hidden"}>
                          <span className="absolute inset-x-3 bottom-0.5 h-[3px] rounded-full bg-faixa-texto [view-transition-name:aba-topo]" />
                        </Activity>
                      </>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Activity mode={phrase ? "hidden" : "visible"}>
              <Button size="sm" variant="faixa" className="hidden md:inline-flex" onClick={() => newTransaction()}>
                <IconPlus aria-hidden />
                Novo lançamento
              </Button>
            </Activity>
            <SyncStatus />
          </div>
        </div>
      </header>
      <Activity mode={phrase ? "visible" : "hidden"}>
        <QuickEntryBar />
      </Activity>
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <ExpiredNotice />
        <Outlet />
      </main>
      <TabBar />
      <TransactionEditor phrase={phrase} />
    </div>
  );
}

function TabBar() {
  const tab = ({ to, label, icon: Icon }: (typeof PAGES)[number]) => (
    <li key={to} className="flex-1">
      <Link
        to={to}
        className="relative flex h-16 flex-col items-center justify-center gap-1 rounded-md text-[0.7rem] text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-primary">
        {({ isActive }) => (
          <>
            <Activity mode={isActive ? "visible" : "hidden"}>
              <span className="absolute inset-x-5 top-0 h-[3px] rounded-full bg-primary [view-transition-name:aba-base]" />
            </Activity>
            <Icon aria-hidden className="size-6" stroke={1.7} />
            {label}
          </>
        )}
      </Link>
    </li>
  );
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] [view-transition-name:rodape] md:hidden">
      <ul className="mx-auto flex max-w-lg items-center px-1">
        {PAGES.slice(0, 2).map(tab)}
        <li className="px-2">
          <Button
            size="icon"
            className="size-13 md:size-13"
            aria-label="Novo lançamento"
            onClick={() => newTransaction()}>
            <IconPlus aria-hidden className="size-6" />
          </Button>
        </li>
        {PAGES.slice(2).map(tab)}
      </ul>
    </nav>
  );
}
