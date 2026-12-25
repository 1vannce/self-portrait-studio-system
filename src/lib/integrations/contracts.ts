export type ExternalServiceConfig = {
  baseUrl: string;
  apiKey: string;
};

function requiredIntegrationConfig(prefix: string): ExternalServiceConfig {
  const baseUrl = process.env[`${prefix}_BASE_URL`];
  const apiKey = process.env[`${prefix}_API_KEY`];

  if (!baseUrl || !apiKey) {
    throw new Error(`${prefix}_BASE_URL and ${prefix}_API_KEY are required.`);
  }

  return { baseUrl, apiKey };
}

export const getBotcakeConfig = () => requiredIntegrationConfig("BOTCAKE");
export const getPaymentServiceConfig = () =>
  requiredIntegrationConfig("PAYMENT_SERVICE");
export const getContavoConfig = () => requiredIntegrationConfig("CONTAVO");

/** Public origin used to build links that leave the app, such as the portal. */
export function getAppUrl(): string {
  const value = process.env.APP_URL?.trim();
  if (!value) {
    throw new Error("APP_URL is required to build customer links.");
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("APP_URL must be a valid http(s) URL.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("APP_URL must use http or https.");
  }

  return url.toString().replace(/\/+$/, "");
}

/**
 * Shared secret Botcake sends on its booking-link request. It is compared in
 * constant time by the route handler and must never be exposed to the browser.
 */
export function getBotcakeAutomationSecret(): string {
  const value = process.env.BOTCAKE_AUTOMATION_SECRET?.trim();
  if (!value) {
    throw new Error("BOTCAKE_AUTOMATION_SECRET is required.");
  }
  return value;
}

/**
 * Shared secret Vercel sends as a bearer token when it runs a schedule. A
 * route that a schedule calls must check it, because the route is public. A
 * short value is refused, since anyone could guess it.
 */
export function getCronSecret(): string {
  const value = process.env.CRON_SECRET?.trim();
  if (!value || value.length < 16) {
    throw new Error("CRON_SECRET must be at least 16 characters.");
  }
  return value;
}
