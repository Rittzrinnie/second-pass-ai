import { Resend } from "resend";
import { DISCLAIMER_EN } from "@/lib/disclaimer";

export async function notifyNewIssues(to: string, siteName: string, count: number) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return { sent: false as const };
  const resend = new Resend(process.env.RESEND_API_KEY);
  await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject: `${count} new accessibility issues on ${siteName}`,
    text: `A scheduled screening found ${count} new issues on ${siteName}.\n\n${DISCLAIMER_EN}`,
  });
  return { sent: true as const };
}
