import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { pool, query } from "@/lib/db";
import { sendSmtpMail } from "@/lib/smtp-mail";

let schemaReady: Promise<void> | undefined;

async function ensureSchema() {
  schemaReady ??= query(`
    CREATE TABLE IF NOT EXISTS public.password_reset_codes (
      email VARCHAR(255) PRIMARY KEY,
      code_hash VARCHAR(64) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified_token_hash VARCHAR(64),
      verified_expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `).then(() => undefined).catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  await schemaReady;
}

export const hashResetValue = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export async function sendResetCode(email: string, name: string) {
  await ensureSchema();
  const existing = await query<{ created_at: Date }>(
    "SELECT created_at FROM public.password_reset_codes WHERE email = $1",
    [email],
  );
  if (existing[0] && Date.now() - new Date(existing[0].created_at).getTime() < 60_000) {
    return;
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashResetValue(code);
  await query(
    `INSERT INTO public.password_reset_codes (email, code_hash, expires_at, attempts, verified_token_hash, verified_expires_at, created_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes', 0, NULL, NULL, NOW())
     ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at, attempts = 0,
       verified_token_hash = NULL, verified_expires_at = NULL, created_at = NOW()`,
    [email, codeHash],
  );

  try {
    await sendSmtpMail({
      from: process.env.SMTP_FROM ?? "",
      to: email,
      subject: "Redefinicao de senha - Super Bertoletti",
      text: `Olá, ${name}. Seu código para redefinir a senha é ${code}. Ele expira em 10 minutos. Se você não solicitou esta alteração, ignore este e-mail.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#222"><h2 style="color:#A01717">Redefinição de senha</h2><p>Olá, ${escapeHtml(name)}. Use o código abaixo para continuar:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#A01717">${code}</p><p>O código expira em 10 minutos. Se você não solicitou esta alteração, ignore este e-mail.</p></div>`,
    });
  } catch (error) {
    await query(
      "DELETE FROM public.password_reset_codes WHERE email = $1 AND code_hash = $2",
      [email, codeHash],
    );
    throw error;
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

export async function createVerifiedResetToken(email: string, code: string) {
  await ensureSchema();
  const rows = await query<{ code_hash: string; attempts: number; expires_at: Date }>(
    `SELECT code_hash, attempts, expires_at FROM public.password_reset_codes
     WHERE email = $1 AND expires_at > NOW()`, [email],
  );
  const record = rows[0];
  if (!record || record.attempts >= 5) return null;
  const submittedHash = Buffer.from(hashResetValue(code), "hex");
  const storedHash = Buffer.from(record.code_hash, "hex");
  if (submittedHash.length !== storedHash.length || !timingSafeEqual(submittedHash, storedHash)) {
    await query("UPDATE public.password_reset_codes SET attempts = attempts + 1 WHERE email = $1", [email]);
    return null;
  }
  const token = randomBytes(32).toString("hex");
  await query(
    `UPDATE public.password_reset_codes SET verified_token_hash = $2,
     verified_expires_at = NOW() + INTERVAL '10 minutes' WHERE email = $1`,
    [email, hashResetValue(token)],
  );
  return token;
}

export async function resetPasswordWithToken(email: string, token: string, passwordHash: string) {
  await ensureSchema();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const authorization = await client.query(
      `DELETE FROM public.password_reset_codes
       WHERE email = $1 AND verified_token_hash = $2 AND verified_expires_at > NOW()
       RETURNING email`,
      [email, hashResetValue(token)],
    );
    if (authorization.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }
    const updated = await client.query(
      "UPDATE public.users SET password_hash = $2, updated_at = NOW() WHERE email = $1",
      [email, passwordHash],
    );
    if (updated.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query("DELETE FROM public.sessions WHERE user_id = (SELECT id FROM public.users WHERE email = $1)", [email]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
