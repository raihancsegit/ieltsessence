import type { Metadata } from "next";
import "./globals.css";
import { ModalProvider } from "@/context/ModalContext";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CounsellingModal from "@/components/modals/CounsellingModal";
import EffectsManager from "@/components/EffectsManager";

export const metadata: Metadata = {
  metadataBase: new URL("https://ieltsessence.com"),
  title: {
    default: "IELTS ESSENCE — Best IELTS Coaching in Badda, Dhaka | Dream • Define • Dominate",
    template: "%s | IELTS ESSENCE — Best IELTS in Badda, Dhaka",
  },
  description:
    "Best IELTS Coaching Center in Badda, Dhaka (Cha-75/C, SM Bhaban, Hossain Market). Band 8.5 Scorer Mentors, Line-by-Line Writing Evaluation, Daily Speaking Practice & Real Mock Tests.",
  keywords: [
    "IELTS ESSENCE",
    "Best IELTS coaching in Badda",
    "Badda best IELTS",
    "IELTS center in Badda Dhaka",
    "IELTS coaching Badda Dhaka 1212",
    "Best IELTS coaching in Uttar Badda",
    "Best IELTS coaching in Madhya Badda",
    "Best IELTS coaching in Merul Badda",
    "বাড্ডা সেরা আইইএলটিএস কোচিং",
    "IELTS Essence Bangladesh",
    "IELTS preparation Dhaka",
    "IELTS Band 8.5",
    "IELTS writing evaluation",
  ],
  authors: [{ name: "IELTS Essence", url: "https://ieltsessence.com" }],
  creator: "IELTS Essence",
  publisher: "IELTS Essence",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/images/logo-icon.png", type: "image/png", sizes: "192x192" },
      { url: "/icon.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: ["/images/logo-icon.png"],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "bn_BD",
    url: "https://ieltsessence.com",
    siteName: "IELTS ESSENCE",
    title: "IELTS ESSENCE — Best IELTS Coaching in Badda, Dhaka",
    description:
      "Best IELTS Coaching Center in Badda, Dhaka. Band 8.5 Scorer Mentors, Line-by-Line Writing Evaluation, Daily Speaking Practice & Real Mock Tests.",
    images: [
      {
        url: "https://ieltsessence.com/images/logo.png",
        width: 1200,
        height: 630,
        alt: "IELTS ESSENCE — Best IELTS Coaching in Badda, Dhaka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "IELTS ESSENCE — Best IELTS Coaching in Badda, Dhaka",
    description: "Dream • Define • Dominate. Band 8.5 Scorer Mentors in Badda, Dhaka.",
    images: ["https://ieltsessence.com/images/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "26e591993a3524f1",
  },
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["EducationalOrganization", "LocalBusiness"],
  "@id": "https://ieltsessence.com/#organization",
  name: "IELTS ESSENCE",
  alternateName: ["IELTS Essence Badda", "IELTS Essence Bangladesh"],
  url: "https://ieltsessence.com",
  logo: {
    "@type": "ImageObject",
    url: "https://ieltsessence.com/images/logo-icon.png",
    width: 512,
    height: 512,
  },
  image: "https://ieltsessence.com/images/logo.png",
  description:
    "Best IELTS Coaching Center in Badda, Dhaka. Offering IELTS Academic & General Training, Band 8.5 Scorer Mentors, Line-by-Line Writing Evaluation & Premium Mock Tests.",
  telephone: "+8801738474611",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Cha-75/C, SM Bhaban, Main Road (Hossain Market), Badda",
    addressLocality: "Badda, Dhaka",
    addressRegion: "Dhaka",
    postalCode: "1212",
    addressCountry: "BD",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 23.7808,
    longitude: 90.4266,
  },
  areaServed: [
    "Badda",
    "Uttar Badda",
    "Madhya Badda",
    "Merul Badda",
    "Gulshan",
    "Rampura",
    "Notun Bazar",
    "Dhaka",
  ],
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
      opens: "09:00",
      closes: "21:00",
    },
  ],
  sameAs: ["https://ieltsessence.com"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body className="antialiased bg-white text-slate-800 flex flex-col min-h-screen">
        <ModalProvider>
          <AnnouncementBar />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <CounsellingModal />
          <EffectsManager />
        </ModalProvider>
      </body>
    </html>
  );
}
