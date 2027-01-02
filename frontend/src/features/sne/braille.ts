/** Uncontracted (grade 1) Unified English Braille for short labels: letters, capitals, numbers and simple marks. */
const LETTERS: Record<string, string> = {
  a: "1", b: "12", c: "14", d: "145", e: "15", f: "124", g: "1245", h: "125", i: "24", j: "245", k: "13", l: "123", m: "134",
  n: "1345", o: "135", p: "1234", q: "12345", r: "1235", s: "234", t: "2345", u: "136", v: "1236", w: "2456", x: "1346", y: "13456", z: "1356",
};
const MARKS: Record<string, string> = { ",": "2", ".": "256", "'": "3", "-": "36", "?": "236", ":": "25" };
const DIGITS = "jabcdefghi";

/** One string of raised dots for each cell. A space is an empty cell; anything not covered is left out. */
export function toCells(text: string): string[] {
  const cells: string[] = [];
  let number = false;
  for (const ch of text.trim()) {
    const low = ch.toLowerCase();
    if (/\d/.test(ch)) {
      if (!number) cells.push("3456");
      cells.push(LETTERS[DIGITS[Number(ch)]]);
      number = true;
    } else if (ch === " ") { cells.push(""); number = false; }
    else if (LETTERS[low]) {
      // After a number the letters a to j would read as digits, so a letter sign comes first.
      if (number && /[a-j]/.test(ch)) cells.push("56");
      if (ch !== low) cells.push("6");
      cells.push(LETTERS[low]);
      number = false;
    } else if (MARKS[ch]) { cells.push(MARKS[ch]); if (!/[.,]/.test(ch)) number = false; }
  }
  return cells;
}

/** Standard braille spacing in millimetres. */
export const DOT = 2.34, CELL = 6.2, LINE = 10, RADIUS = 0.75;
export const brailleSize = (text: string) => ({ w: Math.max(1, toCells(text).length) * CELL - (CELL - DOT), h: DOT * 2 });
export const dots = (text: string) =>
  toCells(text).flatMap((cell, i) => [...cell].map((d) => {
    const n = Number(d) - 1;
    return { x: i * CELL + (n > 2 ? DOT : 0), y: (n % 3) * DOT };
  }));
