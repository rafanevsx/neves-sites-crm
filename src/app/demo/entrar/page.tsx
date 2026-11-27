import { notFound } from "next/navigation";
import { EntrarDemo } from "@/components/demo/EntrarDemo";
import { MODO_DEMO } from "@/lib/demo";

export const metadata = { title: "Abrindo a demonstração" };

export default function EntrarDemoPage() {
  if (!MODO_DEMO) notFound();
  return <EntrarDemo />;
}
