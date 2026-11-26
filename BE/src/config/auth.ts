const configuredOrigins = (process.env.AUTH_TRUSTED_ORIGINS
  ?? "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:3001,http://localhost:3001")
  .split(",").map((origin) => origin.trim());

export const trustedOrigins = new Set(configuredOrigins.map((origin) => {
  const url = new URL(origin);
  if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin) {
    throw new Error("AUTH_TRUSTED_ORIGINS must contain origins without paths or trailing slashes.");
  }
  return url.origin;
}));

export const secureCookie = process.env.NODE_ENV === "production"
  || process.env.SESSION_COOKIE_SECURE === "true";
export const sessionCookieName = "lululola_session";
export const sessionLifetimeMs = 8 * 60 * 60 * 1000;
