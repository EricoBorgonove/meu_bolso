import { MainLayout } from "@/components/layout/main-layout";

export default function ContasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MainLayout>{children}</MainLayout>;
}
