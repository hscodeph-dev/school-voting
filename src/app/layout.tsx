import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "School Voting | Your School. Your Voice. Our Future.", description: "School Voting development preview; voting is not enabled." };
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}
