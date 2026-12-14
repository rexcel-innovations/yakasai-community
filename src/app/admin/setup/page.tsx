import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ActionForm, TextField } from "@/components/form";
import { adminLogout, changePassword, confirmTotp } from "@/server/actions/admin";
import { currentSession, pendingTotpSecret } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Sign in" };

/** The steps between the password and the dashboard: two-factor, then a new password if needed. */
export default async function Setup() {
  const s = await currentSession();
  if (!s) redirect("/admin/login");
  if (s.mfaPassed && !s.admin.mustChangePassword) redirect("/admin");
  const secret = s.mfaPassed ? null : await pendingTotpSecret();
  const uri = secret && `otpauth://totp/Yakasai:${encodeURIComponent(s.admin.username)}?secret=${secret}&issuer=Yakasai`;
  const qr = uri && (await QRCode.toDataURL(uri, { width: 220, margin: 1 }));
  return (
    <main className="narrow">
      {s.mfaPassed ? (
        <>
          <h1>Choose your own password</h1>
          <ActionForm key="password" action={changePassword} submit="Save password">
            <TextField name="current" label="Temporary password" type="password" autoComplete="current-password" required />
            <TextField name="password" label="New password" hint="At least 12 characters." type="password" autoComplete="new-password" required />
            <TextField name="confirm" label="New password again" type="password" autoComplete="new-password" required />
          </ActionForm>
        </>
      ) : (
        <>
          <h1>{uri ? "Set up two-factor sign-in" : "Enter your code"}</h1>
          {qr && (
            <>
              <p>Scan this with an authenticator app, such as Google Authenticator. Then type the 6-digit code it shows.</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} width={220} height={220} alt="QR code for your authenticator app" />
              <p className="hint">No camera? Enter this key: <strong data-testid="totp-secret" style={{ overflowWrap: "anywhere" }}>{secret}</strong></p>
            </>
          )}
          <ActionForm key="code" action={confirmTotp} submit="Continue">
            <TextField name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
          </ActionForm>
        </>
      )}
      <form action={adminLogout}><button className="btn line small">Cancel</button></form>
    </main>
  );
}
