import "./globals.css";
export const metadata = { title: "Mamis Hockey · Cobranzas" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
