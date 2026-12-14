import "./globals.css";
export const metadata = {
  title: "Nate's Recipes",
  description: "Private synthetic recipe collection",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
