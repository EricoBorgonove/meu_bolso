import { MainLayout } from "@/components/layout/main-layout";

export default function CategoriasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MainLayout>{children}</MainLayout>;
}
