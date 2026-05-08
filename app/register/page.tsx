import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import RegisterClientPage from "./RegisterClientPage";

export default async function RegisterPage() {
  const session = await getSession();
  if (session) {
    redirect("/console");
  }

  return <RegisterClientPage />;
}
