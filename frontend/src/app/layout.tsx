import "../styles/tokens.css";

export const metadata = { title: "Eterna" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body style={{ background: "var(--bg)", color: "var(--fg)", fontFamily: "system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
