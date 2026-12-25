import { IconArrowLeft } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { cn } from "cn";
import { Activity, useState, useSyncExternalStore } from "react";

import { Button } from "../components/ui/button";
import { signIn, signUp } from "../data/account";
import { auth, AuthError } from "../data/auth";
import { sessionStore } from "../data/session";
import { Brand } from "../ui/brand";
import { FormField } from "../ui/form-field";
import { Waves } from "../ui/waves";

const link =
  "rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const messageOf = (error: unknown) =>
  error instanceof AuthError ? error.message : "Algo falhou do nosso lado. Tente de novo em instantes.";

const email = ({ value }: { value: string }) =>
  /^\S+@\S+\.\S+$/.test(value.trim()) ? undefined : "Escreva o e-mail completo, como nome@exemplo.com.";
const newPassword = ({ value }: { value: string }) =>
  value.length >= 10 ? undefined : "A senha precisa de pelo menos 10 caracteres.";

/**
 * Quem usa o app neste aparelho. Vazio na página pronta que vem do servidor e até a hidratação, para o HTML das duas
 * bater.
 */
const useSessionKind = () => {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const kind = useSelector(sessionStore, (session) => session?.kind);
  return mounted ? kind : undefined;
};

const HOME = { to: "/", label: "Voltar ao início" } as const;

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  // Quem já usa o app volta para as próprias telas, e não para a capa.
  const back = useSessionKind() ? ({ to: "/painel", label: "Voltar ao painel" } as const) : HOME;
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <Waves className="absolute inset-x-0 top-1/2 -z-10 h-[70vh] w-full -translate-y-1/2 opacity-15" />
      <div className="w-full max-w-md rounded-lg border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <Brand />
          <Link to={back.to} className={cn(link, "inline-flex min-h-11 items-center gap-1.5 text-sm")}>
            <IconArrowLeft aria-hidden className="size-4" />
            {back.label}
          </Link>
        </div>
        <h1 className="mt-7 mb-6 text-3xl titulo">{title}</h1>
        {children}
      </div>
    </main>
  );
}

const Problem = ({ text }: { text: string | null }) => (
  <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
    {text}
  </p>
);

const AdoptNote = () => (
  <Activity mode={useSessionKind() === "guest" ? "visible" : "hidden"}>
    <p className="mb-5 rounded-md bg-muted px-4 py-3 text-sm">
      O que você já lançou neste aparelho vai junto para a conta.
    </p>
  </Activity>
);

export function SignInPage() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { email: "", password: "" },
    onSubmit: async ({ value }) => {
      setProblem(null);
      try {
        await signIn(value.email.trim(), value.password);
        await navigate({ to: "/painel" });
      } catch (error) {
        setProblem(messageOf(error));
      }
    },
  });
  return (
    <Frame title="Entrar">
      <AdoptNote />
      <form
        noValidate
        method="post"
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}>
        <form.Field name="email" validators={{ onSubmit: email }}>
          {(field) => <FormField field={field} label="E-mail" type="email" autoComplete="username" />}
        </form.Field>
        <form.Field
          name="password"
          validators={{ onSubmit: ({ value }) => (value ? undefined : "Escreva a sua senha.") }}>
          {(field) => <FormField field={field} label="Senha" type="password" autoComplete="current-password" />}
        </form.Field>
        <Problem text={problem} />
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(busy) => (
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Entrando…" : "Entrar"}
            </Button>
          )}
        </form.Subscribe>
      </form>
      <p className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
        <Link to="/criar-conta" className={link}>
          Criar uma conta
        </Link>
        <Link to="/nova-senha" className={link}>
          Esqueci a senha
        </Link>
      </p>
    </Frame>
  );
}

export function SignUpPage() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    onSubmit: async ({ value }) => {
      setProblem(null);
      try {
        await signUp(value.name.trim(), value.email.trim(), value.password);
        await navigate({ to: "/painel" });
      } catch (error) {
        setProblem(messageOf(error));
      }
    },
  });
  return (
    <Frame title="Criar conta">
      <AdoptNote />
      <form
        noValidate
        method="post"
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}>
        <form.Field
          name="name"
          validators={{ onSubmit: ({ value }) => (value.trim() ? undefined : "Como podemos chamar você?") }}>
          {(field) => <FormField field={field} label="Nome" autoComplete="name" maxLength={80} />}
        </form.Field>
        <form.Field name="email" validators={{ onSubmit: email }}>
          {(field) => <FormField field={field} label="E-mail" type="email" autoComplete="username" />}
        </form.Field>
        <form.Field name="password" validators={{ onSubmit: newPassword }}>
          {(field) => (
            <FormField
              field={field}
              label="Senha"
              type="password"
              autoComplete="new-password"
              hint="Pelo menos 10 caracteres. Uma frase curta serve bem."
            />
          )}
        </form.Field>
        <Problem text={problem} />
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(busy) => (
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Criando…" : "Criar conta"}
            </Button>
          )}
        </form.Subscribe>
      </form>
      <p className="mt-6 text-sm">
        Já tem uma?{" "}
        <Link to="/entrar" className={link}>
          Entrar
        </Link>
      </p>
    </Frame>
  );
}

/** Pede o link de nova senha e, na volta dele, recebe a senha nova. */
export function NewPasswordPage({ token, enabled }: { token: string | undefined; enabled: boolean }) {
  return (
    <Frame title="Nova senha">
      {token ? (
        <ResetForm token={token} />
      ) : enabled ? (
        <RequestForm />
      ) : (
        <p className="text-muted-foreground">
          O envio de e-mails ainda não está ligado aqui, então não dá para criar uma senha nova por este caminho.{" "}
          <Link to="/entrar" className={link}>
            Voltar
          </Link>
        </p>
      )}
    </Frame>
  );
}

function RequestForm() {
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { email: "" },
    onSubmit: async ({ value }) => {
      setProblem(null);
      try {
        await auth.requestReset(value.email.trim());
        setSent(true);
      } catch (error) {
        setProblem(messageOf(error));
      }
    },
  });
  if (sent)
    return <output>Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por uma hora.</output>;
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}>
      <form.Field name="email" validators={{ onSubmit: email }}>
        {(field) => <FormField field={field} label="E-mail da conta" type="email" autoComplete="username" />}
      </form.Field>
      <Problem text={problem} />
      <Button type="submit" size="lg">
        Enviar o link
      </Button>
    </form>
  );
}

function ResetForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { password: "" },
    onSubmit: async ({ value }) => {
      setProblem(null);
      try {
        await auth.resetPassword(token, value.password);
        await navigate({ to: "/entrar", replace: true });
      } catch (error) {
        setProblem(messageOf(error));
      }
    },
  });
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}>
      <form.Field name="password" validators={{ onSubmit: newPassword }}>
        {(field) => (
          <FormField
            field={field}
            label="Senha nova"
            type="password"
            autoComplete="new-password"
            hint="Pelo menos 10 caracteres."
          />
        )}
      </form.Field>
      <Problem text={problem} />
      <Button type="submit" size="lg">
        Salvar a senha
      </Button>
    </form>
  );
}
