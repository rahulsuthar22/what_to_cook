import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

const SITE_URL = 'https://what-to-cook-rose.vercel.app';
const APP_NAME = 'What To Cook';
const OG_TITLE = 'What To Cook – Discover What to Cook Today';
const OG_DESCRIPTION =
  'Never wonder what to cook again! Discover delicious Indian recipes, explore dishes, find recipes using ingredients you have, and get smart suggestions for your next meal.';
const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;
const OG_IMAGE_ALT =
  'What To Cook – Discover delicious Indian recipes, match your ingredients, and get smart meal suggestions';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: APP_NAME,
  title: {
    default: OG_TITLE,
    template: `%s | ${APP_NAME}`,
  },
  description: OG_DESCRIPTION,
  keywords: [
    'what to cook',
    'Indian recipes',
    'recipe recommendation',
    'cook with ingredients',
    'meal planner',
    'grocery list generator',
    'reduce food waste',
  ],
  authors: [{ name: 'Rahul Suthar' }],
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  icons: {
    icon: '/app_icon.png',
    apple: '/app_icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: `${SITE_URL}/`,
    siteName: APP_NAME,
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_URL,
        secureUrl: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: OG_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_URL,
        alt: OG_IMAGE_ALT,
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
