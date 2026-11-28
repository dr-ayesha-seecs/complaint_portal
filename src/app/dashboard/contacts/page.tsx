import { redirect } from "next/navigation";
import { ContactsAdmin } from "@/components/ContactsAdmin";
import { listDirectory } from "@/lib/admin";
import { getCurrentUser } from "@/lib/current-user";
import { canManageDirectory } from "@/lib/rbac";
import { harassmentSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canManageDirectory(user)) redirect("/dashboard");
  const [directory, harassment] = await Promise.all([listDirectory(), harassmentSettings()]);
  return (
    <>
      <h1>Department and dean contacts</h1>
      <p>Every new complaint is emailed to the chairperson of the department (or office head) and the dean of the faculty, with the official dean mailbox copied. Where no head is set yet, the dean receives it; for University Administration offices the Registrar is the fallback. Bullying, discrimination and harassment complaints go only to the focal person and committee below and to the Vice Chancellor, never to chairpersons or deans.</p>
      <ContactsAdmin directory={directory} harassment={harassment} />
    </>
  );
}
