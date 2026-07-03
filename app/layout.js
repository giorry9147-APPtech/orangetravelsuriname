import "./globals.css";
import Sidebar from "./components/Sidebar";

export const metadata = {
  title: "Orange Travel Suriname — Booking Suite",
  description: "Multi-channel boekingsverwerking met live AI-agent",
};

export default function RootLayout({ children }) {
  return (
    <html lang="nl">
      <body>
        <div className="app">
          <Sidebar />
          <div className="main">{children}</div>
        </div>
      </body>
    </html>
  );
}
