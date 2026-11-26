import "./globals.css";
import { Nav } from "@/components/nav";

export const metadata = {
  title: "Golden Hour – Mumbai Ambulance Routing",
  description: "Readiness-first hospital recommendation and pre-alert for Mumbai emergency dispatch (prototype, simulated data).",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col md:flex-row">
          <Nav />
          <main className="min-w-0 flex-1 p-4 md:m-3 md:ml-0 md:rounded-3xl md:bg-[#f6f8f6] md:p-7">{children}</main>
        </div>
      </body>
    </html>
  );
}
