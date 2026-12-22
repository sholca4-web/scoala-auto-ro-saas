import "@fontsource-variable/inter";
import "../lib/style.css";
import "../lib/dashboard.css";
import "../lib/premium.css";
import "../lib/folio.css";
import "../lib/apex.css";
import "../lib/lists.css";
import Head from "next/head";
export default function App({ Component, pageProps }: any) {
  return (
    <>
      <Head>
        <title>AxisDrive Pro • Școala auto</title>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#191a1e" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
