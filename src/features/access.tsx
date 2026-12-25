import { IconArrowLeft } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { Activity, useEffect, useState } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { finishGoogle, signIn, signUp, startGoogle } from "../data/account";
import { auth, AuthError, googleProblem, loadOptions } from "../data/auth";
import { Brand } from "../ui/brand";
import { FormField } from "../ui/form-field";
import { GoogleMark } from "../ui/google-mark";
import { Texture } from "../ui/texture";
import { useSessionKind } from "./session-kind";

const link = buttonClass({ variant: "link", size: "inline" });
const messageOf = (error: unknown) =>
  error instanceof AuthError ? error.message : "Algo falhou do nosso lado. Tente de novo em instantes.";

const email = ({ value }: { value: string }) =>
  /^\S+@\S+\.\S+$/.test(value.trim()) ? undefined : "Escreva o e-mail completo, como nome@exemplo.com.";
const newPassword = ({ value }: { value: string }) =>
  value.length >= 10 ? undefined : "A senha precisa de pelo menos 10 caracteres.";

const HOME = { to: "/", label: "Voltar ao início" } as const;

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  // Quem já usa o app volta para as próprias telas, e não para a capa.
  const back = useSessionKind() ? ({ to: "/painel", label: "Voltar ao painel" } as const) : HOME;
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(20rem,2fr)_3fr] md:grid-rows-1">
      <header className="relative isolate flex flex-col justify-between overflow-hidden bg-faixa px-5 py-4 text-faixa-texto md:p-10">
        <Texture className="opacity-15" />
        <Link
          to="/"
          aria-label="Valor Seguro, página inicial"
          className="inline-flex min-h-11 items-center self-start rounded-md outline-none focus-visible:ring-3 focus-visible:ring-faixa-foco">
          <Brand />
        </Link>
        <p className="hidden max-w-[14ch] text-4xl leading-tight titulo md:block lg:text-5xl">
          Saiba para onde vai o seu dinheiro
        </p>
      </header>
      <main className="grid content-start px-5 py-6 md:content-center md:p-10">
        <div className="mx-auto w-full max-w-md chegar">
          <Link to={back.to} className={cn(link, "inline-flex min-h-11 items-center gap-1.5 text-sm")}>
            <IconArrowLeft aria-hidden className="size-4" />
            {back.label}
          </Link>
          <h1 className="mt-4 mb-6 text-3xl titulo md:text-4xl">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

const Problem = ({ text }: { text: string | null }) => (
  <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
    {text}
  </p>
);

const AdoptNote = () => (
  <Activity mode={useSessionKind() === "guest" ? "visible" : "hidden"}>
    <p className="mb-5 text-muted-foreground">O que você já lançou neste aparelho vai junto para a conta.</p>
  </Activity>
);

/** Some só quando o servidor diz que não oferece o Google, para o formulário não andar enquanto a página carrega. */
function GoogleButton() {
  const [offered, setOffered] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    void loadOptions().then((options) => options && setOffered(options.google));
  }, []);
  const go = async () => {
    setProblem(null);
    setBusy(true);
    try {
      await startGoogle();
    } catch (error) {
      setProblem(messageOf(error));
    }
    // Quem desiste e volta encontra o botão pronto.
    setBusy(false);
  };
  return (
    <Activity mode={offered ? "visible" : "hidden"}>
      <div className="grid gap-3">
        <Button variant="outline" size="lg" disabled={busy} onClick={() => void go()}>
          <GoogleMark />
          Continuar com o Google
        </Button>
        <Problem text={problem} />
        <p className="flex items-center gap-3 pt-2 pb-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
          ou com e-mail e senha
        </p>
      </div>
    </Activity>
  );
}

/** Termina a entrada com o Google e abre o painel, ou diz por que não deu. */
export function GoogleReturnPage({ isNew, error }: { isNew: boolean; error: string | undefined }) {
  const navigate = useNavigate();
  const [problem, setProblem] = useState(error === undefined ? null : googleProblem(error));
  useEffect(() => {
    if (error !== undefined) return;
    finishGoogle(isNew).then(
      () => navigate({ to: "/painel", replace: true }),
      (reason: unknown) => setProblem(messageOf(reason))
    );
  }, [error, isNew, navigate]);
  return (
    <Frame title={problem ? "Não deu para entrar" : "Entrando…"}>
      <Problem text={problem} />
      <Activity mode={problem ? "visible" : "hidden"}>
        <Link to="/entrar" replace className={buttonClass({ size: "lg", className: "mt-6" })}>
          Voltar para a entrada
        </Link>
      </Activity>
    </Frame>
  );
}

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
      <GoogleButton />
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
      <GoogleButton />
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
