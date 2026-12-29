/**
 * Everything decided at build time, in one place (ADR-036): `define` constants from
 * vite.config.ts and the VITE_* variables CI passes in (.github/workflows/android.yml).
 * A new store channel (RuStore, iOS) or a hosted service (Chompbook Pro) adds its switches
 * and endpoints here, not in screens. Nothing here is a secret: it all ships in the app.
 */

/** package.json version, e.g. "0.19.1". */
export const APP_VERSION: string = __APP_VERSION__;
/** "owner/repo" on GitHub (source link). */
export const APP_REPO: string = __APP_REPO__;

/** Android application id and Google Play package (ADR-034). Must never change. */
export const APP_ID = "online.chompbook.app";
/** The app's Google Play page. */
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${APP_ID}`;
/** Our site (ADR-045): the app's page with its documents and the OpenRouter return page. No trailing slash. */
export const SITE_URL = "https://garageclubgames.ru/chompbook";
/** Privacy policy / terms of use on our site, in Russian for the Russian interface. */
export const legalUrl = (page: "privacy" | "terms", lang: string): string => `${SITE_URL}/${lang === "ru" ? "ru/" : ""}${page}/`;


/** The developer's report endpoint (ADR-025/033); empty = reports are shared by hand. Empty in all store builds since 2.2.0 (ADR-045). */
export const REPORT_URL: string = import.meta.env.VITE_REPORT_URL ?? "";
/** Recipient for reports shared by hand; empty = the default support address. */
export const REPORT_EMAIL_OVERRIDE: string = import.meta.env.VITE_REPORT_EMAIL ?? "";

/** RevenueCat public SDK key for Android (Chompbook Pro purchases, ADR-037); public by design. Empty = Pro can't be bought in this build and isn't shown (all builds since 2.2.0, ADR-045). */
export const REVENUECAT_ANDROID_KEY: string = import.meta.env.VITE_REVENUECAT_ANDROID_KEY ?? "";
/** Chompbook AI server (Pro, ADR-037), OpenAI-compatible. */
export const PRO_API: string = (import.meta.env.VITE_PRO_API || "https://api.chompbook.online/v1").replace(/\/+$/, "");

/** Google OAuth client ids for the one-tap Gemini key (docs/GEMINI_SETUP.md); empty = the flow is off. */
export const GOOGLE_WEB_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ?? "";
export const GOOGLE_IOS_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID ?? "";
