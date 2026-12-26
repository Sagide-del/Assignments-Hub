/** One colour for each group of subjects, dark enough for white text. `backend/src/pdf/sheet-theme.ts` uses the same ones. */
const FAMILIES: [RegExp, string][] = [
  [/math/i, "#1d4ed8"],
  [/literature|fasihi/i, "#8a2463"], [/sign language|indigenous/i, "#6d28a8"], [/kiswahili/i, "#0b7355"], [/french/i, "#3b3fa8"], [/german/i, "#a8480c"], [/arabic/i, "#0e6672"], [/mandarin|chinese/i, "#b3261e"], [/english|language/i, "#1f5fa8"],
  [/biology|agricultur|nutrition|environment|health/i, "#1f7a3d"], [/science|chemistry|physics/i, "#0e6e6e"], [/comput|technical|technolog|electric|aviation|engineer|craft/i, "#475a9c"],
  [/history|geograph|social|citizen|religio|cre\b|ire\b|hre\b|life skill/i, "#a0460f"], [/business|econom/i, "#7a5a00"], [/music|dance|art|theatre|drama|creative|sport|physical/i, "#a11d5f"],
];
export const LIME = "#b9d421", INK = "#101820";
export const sheetAccent = (subject: string) => FAMILIES.find(([name]) => name.test(subject))?.[1] ?? "#3f6212";
/** The colour mixed with white: 0 is white, 1 is the colour. */
export const tint = (hex: string, amount: number) => `#${[1, 3, 5].map((i) => Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * amount).toString(16).padStart(2, "0")).join("")}`;
