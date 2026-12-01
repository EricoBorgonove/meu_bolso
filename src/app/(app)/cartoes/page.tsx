import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Cartões",
};

export default function CartoesPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Cartões de crédito"
        description="Cartões, faturas e vencimentos serão adicionados em uma próxima etapa."
      />
    </div>
  );
}
