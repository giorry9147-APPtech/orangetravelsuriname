import "./globals.css";
import { Inter } from "next/font/google";
import Sidebar from "./components/Sidebar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata = {
  title: "Orange Travel Suriname — Booking Suite",
  description: "Multi-channel boekingsverwerking met live AI-agent",
};

export default function RootLayout({ children }) {
  return (
    <html lang="nl" className={inter.variable}>
      <body>
        <div className="app">
          <Sidebar />
          <div className="main">{children}</div>
        </div>
      </body>
    </html>
  );
}
