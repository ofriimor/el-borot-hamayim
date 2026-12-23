/** "Author · CC BY-SA 4.0" → its parts, with the address of the licence text. */
export function readCredit(credit: string): { author: string; licence: string; url: string | null } {
  const at = credit.lastIndexOf(" · ");
  const licence = (at < 0 ? "" : credit.slice(at + 3)).trim();
  const author = (at < 0 ? credit : credit.slice(0, at)).trim();
  const cc = licence.match(/^CC (BY(?:-SA)?) (\d\.\d)$/);
  const url = cc ? `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/` : licence === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : null;
  return { author, licence, url };
}
