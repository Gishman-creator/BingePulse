import { getSessionUser } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "./admin-client";
import { getUsers } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    redirect("/");
  }

  const users = await getUsers();

  // Map users to clean serializable structure
  const cleanUsers = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    created_at: u.created_at,
  }));

  return <AdminDashboardClient initialUsers={cleanUsers} />;
}
