import type { Metadata } from "next";
import { ActionForm, TextField } from "@/components/form";
import { Lockup } from "@/components/lockup";
import { adminLogin } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLogin() {
  return (
    <main className="narrow">
      <Lockup href="/" seal="zumunta" name="Yakasai Community" />
      <h1>Admin sign-in</h1>
      <ActionForm action={adminLogin} submit="Sign in">
        <TextField name="username" label="Username" autoComplete="username" autoCapitalize="none" required />
        <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
      </ActionForm>
    </main>
  );
}
