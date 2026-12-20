import { redirect } from "next/navigation";
import App from "@/components/App";
import { loadAll } from "@/lib/records";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const data = await loadAll(user);
  return <App user={user} initial={data} />;
}
