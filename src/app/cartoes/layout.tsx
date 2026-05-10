import { MainLayout } from "@/components/layout/main-layout";

export default function CartoesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MainLayout>{children}</MainLayout>;
}
