import "./globals.css";

export const metadata = {
  title: "Hybrid Engine Sensor Dashboard",
  description: "Live load cell, pressure and temperature readings from the test stand over XBee",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
