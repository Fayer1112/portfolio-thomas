import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { contactSchema } from '@/lib/validators';
import { MIN_FILL_MS, contentFlag, isRateLimited, escapeHtml } from '@/lib/antispam';

// Réponse identique à un vrai envoi : un bot filtré ne sait pas qu'il l'a été.
const silentOk = () => NextResponse.json({ success: true });

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }

  // 1. Champ piège rempli, ou formulaire rempli trop vite : bot
  const elapsed = Number(body.elapsed);
  if ((typeof body.website === 'string' && body.website.trim() !== '') || !Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
    return silentOk();
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten() }, { status: 422 });
  }
  const { name, email, subject, message } = parsed.data;

  // 2. Trop d'envois depuis la même adresse IP
  if (await isRateLimited(req)) {
    return NextResponse.json({ error: 'Trop de messages envoyés. Réessayez plus tard.' }, { status: 429 });
  }

  // 3. Contenu typique du spam
  const flag = contentFlag(name, message);
  if (flag) {
    console.warn('Contact filtré :', flag);
    return silentOk();
  }

  const h = { name: escapeHtml(name), email: escapeHtml(email), subject: escapeHtml(subject), message: escapeHtml(message) };

  try {
    const transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
      port:   Number(process.env.SMTP_PORT) || 465,
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from:    `"Portfolio Thomas" <${process.env.SMTP_USER}>`,
      to:      process.env.CONTACT_EMAIL || 'leloupthomas.pro@gmail.com',
      replyTo: email,
      subject: `[Portfolio] ${subject.replace(/[\r\n]+/g, ' ')} : ${name.replace(/[\r\n]+/g, ' ')}`,
      text:    `De: ${name} (${email})\n\n${message}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
          <h2 style="color:#7C3AED">Nouveau message du portfolio</h2>
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:8px;font-weight:bold;width:100px">Nom</td><td>${h.name}</td></tr>
            <tr><td style="padding:8px;font-weight:bold">Email</td><td><a href="mailto:${h.email}">${h.email}</a></td></tr>
            <tr><td style="padding:8px;font-weight:bold">Objet</td><td>${h.subject}</td></tr>
          </table>
          <div style="margin-top:20px;padding:16px;background:#f5f5f5;border-radius:8px;white-space:pre-wrap">${h.message}</div>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Email error:', err);
    return NextResponse.json({ error: 'Erreur envoi email' }, { status: 500 });
  }
}
