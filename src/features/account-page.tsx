import { IconDownload, IconLogout } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { Activity, useState, useTransition } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../components/ui/dialog";
import { ToggleGroup } from "../components/ui/toggle-group";
import { countUnsent, deleteAccount, eraseGuest, signOut } from "../data/account";
import { auth, AuthError } from "../data/auth";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { sessionStore } from "../data/session";
import { setTheme, themeStore } from "../data/theme";
import { toCsv } from "../domain/export";
import { FormField } from "../ui/form-field";
import { PageBody, PageTitle } from "../ui/section";
import { toasts } from "../ui/toasts";

const THEMES = [
  { value: "system", label: "Do aparelho" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
] as const;

const Row = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <section className="grid items-center justify-items-start gap-x-16 gap-y-4 border-b py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
    <div className="max-w-md">
      <h2 className="text-lg titulo">{title}</h2>
      <p className="mt-0.5 text-muted-foreground">{text}</p>
    </div>
    {children}
  </section>
);

/** Sai da página inteira, para nada da conta ficar na memória. */
const leave = () => location.assign("/");

export function AccountPage() {
  const session = useSelector(sessionStore, (state) => state);
  const theme = useSelector(themeStore, (state) => state);
  const guest = session?.kind === "guest";
  return (
    <>
      <PageTitle title={session?.kind === "user" ? session.name : "Sem conta"}>
        {session?.kind === "user"
          ? session.email
          : "Tudo o que você lançou está só neste aparelho. Se ele se perder ou o navegador for limpo, os dados vão junto."}
      </PageTitle>
      <PageBody className="pt-1 md:pt-3">
        <Activity mode={guest ? "visible" : "hidden"}>
          <Row
            title="Guarde seus dados numa conta"
            text="O que já está aqui vai junto, e você pode usar em outros aparelhos.">
            <div className="flex gap-2">
              <Link to="/entrar" className={buttonClass({ variant: "outline" })}>
                Já tenho conta
              </Link>
              <Link to="/criar-conta" className={buttonClass({})}>
                Criar conta
              </Link>
            </div>
          </Row>
        </Activity>
        <Row title="Aparência" text="Claro, escuro ou igual ao aparelho.">
          <ToggleGroup label="Aparência" value={theme} options={THEMES} onChange={setTheme} />
        </Row>
        <ExportRow />
        {guest ? <EraseRow /> : <SignOutRow />}
        <Activity mode={guest ? "hidden" : "visible"}>
          <DeleteRow />
        </Activity>
        <Row title="Página inicial" text="A apresentação do app, com o mês de exemplo.">
          <Link to="/" className={buttonClass({ variant: "outline" })}>
            Ver a página inicial
          </Link>
        </Row>
      </PageBody>
    </>
  );
}

function ExportRow() {
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(transactions, tags)], { type: "text/csv;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `valor-seguro-${today}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Row
      title="Levar seus dados"
      text="Uma planilha com todos os lançamentos, que abre no Excel e no Google Planilhas.">
      <Button variant="outline" onClick={download} disabled={transactions.length === 0}>
        <IconDownload aria-hidden />
        Baixar planilha
      </Button>
    </Row>
  );
}

const failed = (error: unknown) =>
  toasts.add({
    title: error instanceof AuthError ? error.message : "Não deu certo. Tente de novo em instantes.",
    priority: "high",
  });

function SignOutRow() {
  const space = useSpace();
  const [unsent, setUnsent] = useState(0);
  const [asking, setAsking] = useState(false);
  const [leaving, startLeaving] = useTransition();
  const go = () =>
    startLeaving(async () => {
      try {
        await signOut();
        leave();
      } catch (error) {
        failed(error);
      }
    });
  const ask = async () => {
    const count = Math.max(space.pending.state, await countUnsent(space.id));
    if (count === 0) return go();
    setUnsent(count);
    setAsking(true);
  };
  return (
    <Row title="Sair" text="Os dados da conta são apagados deste aparelho e voltam quando você entrar.">
      <Button variant="outline" onClick={() => void ask()} disabled={leaving}>
        <IconLogout aria-hidden />
        Sair
      </Button>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogTitle>
            {unsent === 1 ? "Uma mudança ainda não subiu" : `${unsent} mudanças ainda não subiram`}
          </DialogTitle>
          <DialogDescription>
            Se você sair agora, elas se perdem. Conecte-se à internet e espere o aviso “Em dia” para sair sem perder
            nada.
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="destructive" onClick={go} disabled={leaving}>
              Sair e perder
            </Button>
            <Button onClick={() => setAsking(false)}>Esperar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Row>
  );
}

function EraseRow() {
  const [asking, setAsking] = useState(false);
  return (
    <Row title="Apagar tudo" text="Remove todos os lançamentos, orçamentos e rótulos deste aparelho.">
      <Button variant="destructive" onClick={() => setAsking(true)}>
        Apagar tudo
      </Button>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogTitle>Apagar tudo deste aparelho?</DialogTitle>
          <DialogDescription>Sem uma conta não existe outra cópia. Não dá para desfazer.</DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAsking(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={() => void eraseGuest().then(leave, failed)}>
              Apagar tudo
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Row>
  );
}

function DeleteRow() {
  const [asking, setAsking] = useState(false);
  // Quem entrou com o Google não tem senha para confirmar.
  const [hasPassword, setHasPassword] = useState(true);
  const [opening, startOpening] = useTransition();
  const ask = () =>
    startOpening(async () => {
      try {
        setHasPassword(await auth.hasPassword());
        setAsking(true);
      } catch (error) {
        failed(error);
      }
    });
  const form = useForm({
    defaultValues: { password: "" },
    onSubmit: async ({ value }) => {
      try {
        await deleteAccount(hasPassword ? value.password : undefined);
        leave();
      } catch (error) {
        failed(error);
      }
    },
  });
  return (
    <Row title="Excluir a conta" text="Apaga a conta e todos os dados dela, aqui e no servidor.">
      <Button variant="destructive" onClick={ask} disabled={opening}>
        Excluir a conta
      </Button>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogTitle>Excluir a conta?</DialogTitle>
          <DialogDescription>
            Não dá para desfazer. Se quiser guardar os lançamentos, baixe a planilha antes.
          </DialogDescription>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}>
            <Activity mode={hasPassword ? "visible" : "hidden"}>
              <form.Field
                name="password"
                validators={{ onSubmit: ({ value }) => (value || !hasPassword ? undefined : "Escreva a sua senha.") }}>
                {(field) => (
                  <FormField field={field} label="Sua senha" type="password" autoComplete="current-password" />
                )}
              </form.Field>
            </Activity>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAsking(false)}>
                Cancelar
              </Button>
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(busy) => (
                  <Button type="submit" variant="destructive" disabled={busy}>
                    {busy ? "Excluindo…" : "Excluir a conta"}
                  </Button>
                )}
              </form.Subscribe>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Row>
  );
}
