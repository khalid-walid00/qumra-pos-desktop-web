import { useEffect, useRef } from "react";
import { useAuth } from "@qumra/shared/lib/stores/auth";

export function Analytics() {
  const userEmail = useAuth((s) => s.user?.email);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    const head = document.head;

    // Facebook Pixel base
    const f1 = document.createElement("script");
    f1.textContent =
      '!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");';
    head.appendChild(f1);

    // Facebook Pixel init with optional advanced matching
    const f2 = document.createElement("script");
    const init = userEmail
      ? `fbq("init","963349508935940",{em:"${userEmail}"});`
      : `fbq("init","963349508935940");`;
    f2.textContent = init + 'fbq("track","PageView");';
    head.appendChild(f2);

    // Google Analytics
    const g1 = document.createElement("script");
    g1.async = true;
    g1.src = "https://www.googletagmanager.com/gtag/js?id=G-93XSV8YDMG";
    head.appendChild(g1);

    const g2 = document.createElement("script");
    g2.textContent =
      'window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-93XSV8YDMG");';
    head.appendChild(g2);

    // Microsoft Clarity
    const c1 = document.createElement("script");
    c1.textContent =
      '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","qk9ta4syqp");';
    head.appendChild(c1);

    // TikTok Analytics
    const t1 = document.createElement("script");
    t1.textContent =
      '!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};ttq.load("D3EJUNJC77UEJKF0BJ50");ttq.page();}(window,document,"ttq");';
    head.appendChild(t1);
  }, [userEmail]);

  return (
    <noscript>
      <img
        height="1"
        width="1"
        style={{ display: "none" }}
        src="https://www.facebook.com/tr?id=963349508935940&ev=PageView&noscript=1"
        alt=""
      />
    </noscript>
  );
}
