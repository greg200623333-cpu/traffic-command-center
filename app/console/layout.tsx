import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import ConsoleClientLayout from "./ConsoleClientLayout";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (session) {
    return (
      <ConsoleClientLayout
        username={session.username}
        operatorName={session.operatorName}
        role={session.role}
      >
        {children}
      </ConsoleClientLayout>
    );
  }

  // Demo operator fallback for competition version
  const cookieStore = await cookies();
  const demoOperator = cookieStore.get("shumai_operator_name")?.value;
  if (demoOperator) {
    return (
      <ConsoleClientLayout
        username={demoOperator}
        operatorName={demoOperator}
        role="operator"
      >
        {children}
      </ConsoleClientLayout>
    );
  }

  redirect("/login?redirect=/console");
}
