import "@fontsource-variable/inter";
import "../lib/style.css";
import "../lib/dashboard.css";
import "../lib/premium.css";
import "../lib/folio.css";
import Head from "next/head";
export default function App({ Component, pageProps }: any) {
  return (
    <>
      <Head>
        <title>AutoPilot Pro • Școala auto</title>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#5846df" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
