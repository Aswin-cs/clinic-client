import { Plus_Jakarta_Sans, Roboto } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const roboto = Roboto({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata = {
  title: "CarePlus Clinic Desk",
  description: "Internal Reception & Clinical Portal",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${roboto.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
