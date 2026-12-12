import Script from "next/script";

/** Google Analytics measurement ID (G-XXXXXXXXXX). Set in netlify.toml for the live site only, so local visits are never counted. */
const gaId = process.env.NEXT_PUBLIC_GA_ID;

/** Loads the Google tag after the page is interactive. Renders nothing when no ID is set. */
export default function Analytics() {
  if (!gaId) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",${JSON.stringify(gaId)});`}
      </Script>
    </>
  );
}
