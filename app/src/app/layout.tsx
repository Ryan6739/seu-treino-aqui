import type { ReactNode } from "react";

export const metadata = {
  title: "Personal & Alunos",
  description: "Treinos semanais entre personal trainers e alunos",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
