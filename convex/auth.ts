import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";

import { components, internal } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import authConfig from "./auth.config";
import { emailEnabled, sendEmail } from "./email";

/** O login com Google só existe quando as duas metades da credencial estão no deployment. */
const google = () => {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
};

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

export const authComponent = createClient<DataModel>(components.betterAuth);

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    baseURL: process.env.SITE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    session: { expiresIn: 60 * DAY, updateAge: DAY },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: HOUR,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Crie uma nova senha no Valor Seguro",
          text: `Para criar uma nova senha, abra o link abaixo. Ele vale por 1 hora.\n\n${url}\n\nSe você não pediu isso, ignore este e-mail: sua senha continua a mesma.`,
        });
      },
    },
    socialProviders: { google: google() ? { ...google()!, prompt: "select_account" } : undefined },
    account: {
      // O cadastro com senha não confirma o e-mail: quem usasse o de outra pessoa receberia a conta Google dela junto.
      accountLinking: { disableImplicitLinking: true },
      encryptOAuthTokens: true,
    },
    // Para onde vai uma volta do Google que não dá nem para reconhecer.
    onAPIError: { errorURL: `${process.env.SITE_URL}/entrando` },
    user: {
      deleteUser: {
        enabled: true,
        afterDelete: async (user) => {
          if ("runMutation" in ctx) await ctx.runMutation(internal.sync.purge, { userId: user.id });
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 60, max: 8 },
        // Só leva ao Google; quem confere a senha é ele. O padrão, 3 em 10 segundos, barraria uma casa inteira.
        "/sign-in/social": { window: 60, max: 10 },
        "/sign-up/email": { window: HOUR, max: 10 },
        "/request-password-reset": { window: HOUR, max: 5 },
      },
    },
    advanced: {
      // O Worker repassa o IP que o Cloudflare viu; o do Convex seria sempre o do Worker.
      ipAddress: { ipAddressHeaders: ["x-client-ip"] },
    },
    plugins: [convex({ authConfig })],
  });

/** O que a tela de entrada pode oferecer neste deployment. */
export const options = query({
  args: {},
  handler: () => ({ passwordReset: emailEnabled(), google: google() !== null }),
});
