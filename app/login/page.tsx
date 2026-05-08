import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginClientPage from "./LoginClientPage";

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect("/console");
  }

  return <LoginClientPage />;
}
