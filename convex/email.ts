type Email = { readonly to: string; readonly subject: string; readonly text: string };

/** Há um provedor de e-mail configurado neste deployment. */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Envia pelo Resend. Só roda em actions e rotas HTTP, onde o Convex permite `fetch`. */
export async function sendEmail({ to, subject, text }: Email) {
  if (!emailEnabled()) throw new Error("Envio de e-mail não configurado.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!response.ok) throw new Error(`Resend respondeu ${response.status}.`);
}
