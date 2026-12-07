import { redirect } from "next/navigation";
import { UsersAdmin } from "@/components/UsersAdmin";
import { listDirectory } from "@/lib/admin";
import { listUsers } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";
import { canManageUsers } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canManageUsers(user)) redirect("/dashboard");
  const [users, directory] = await Promise.all([listUsers(), listDirectory()]);
  return (
    <>
      <h1>Staff accounts</h1>
      <p>System administrators manage accounts and contacts. By default they do not see complaint files; an administrator may also be given HoD access for one department, which follows the same scope as a chairperson. The Vice Chancellor can read every complaint and assign a file to an additional officer, but cannot change accounts or contacts. A dean is limited to one faculty, a chairperson to one department. Complaints staff follow the same boundary. Complaints are not anonymous: everyone handling a case sees the student&apos;s name and contact details. Bullying, discrimination and harassment files are seen only by the harassment focal person and the Vice Chancellor. The Student Council sees all other complaints across the university, can file for students and add notes, but cannot change status, respond, escalate or be assigned.</p>
      <UsersAdmin users={users} directory={directory} />
    </>
  );
}
