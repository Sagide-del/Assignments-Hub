import type { Request } from "express";
/** Railway gives the visitor's address in X-Real-IP. Anywhere else the header proves nothing. It is used for limits and display, never to grant access. */
export const clientAddress = (req: Request) => {
  const real = process.env.RAILWAY_PROJECT_ID ? req.headers["x-real-ip"] : undefined;
  return (typeof real === "string" && real) || req.ip;
};
/** "Chrome on Windows": enough to recognise a device. */
export function deviceName(agent?: string) {
  if (!agent) return "Unknown device";
  const find = (names: [RegExp, string][]) => names.find(([r]) => r.test(agent))?.[1];
  const browser = find([[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = find([[/Android/, "Android"], [/iPhone|iPad/, "iPhone or iPad"], [/Windows/, "Windows"], [/Mac OS/, "Mac"], [/Linux|CrOS/, "Linux"]]);
  return browser || system ? `${browser ?? "Browser"} on ${system ?? "an unknown system"}` : "Unknown device";
}
