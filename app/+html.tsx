import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Aaskitt - Connect, Chat & Discover Communities Nearby</title>
        <meta
          name="description"
          content="Aaskitt is your local community and student marketplace platform. Join public communities, engage in discussions, and buy or sell items nearby."
        />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://aaskitt.com" />

        {/* Favicon */}
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" href="/favicon.png" />

        {/* OpenGraph Default */}
        <meta property="og:site_name" content="Aaskitt" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Aaskitt - Connect, Chat & Discover Communities Nearby" />
        <meta
          property="og:description"
          content="Aaskitt is your local community and student marketplace platform. Join public communities, engage in discussions, and buy or sell items nearby."
        />
        <meta property="og:image" content="https://aaskitt.com/assets/icon.png" />

        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
