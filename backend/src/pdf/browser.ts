import chromium from "@sparticuz/chromium";
import LambdaFS from "@sparticuz/chromium/build/lambdafs";
import { dirname, join } from "path";
import puppeteer from "puppeteer-core";

/**
 * The packaged browser with the libraries and fonts it comes with. The package adds those only on AWS Lambda,
 * and our server image has neither, so every PDF failed to open there. Only the browser receives these settings:
 * other programs started by this server must keep the system's own libraries.
 */
let packaged: Promise<{ executablePath: string; env: NodeJS.ProcessEnv }> | undefined;
const prepare = () =>
  (packaged ??= (async () => {
    const executablePath = await chromium.executablePath();
    const libraries = await LambdaFS.inflate(join(dirname(require.resolve("@sparticuz/chromium/package.json")), "bin", "al2023.tar.br"));
    return { executablePath, env: { ...process.env, LD_LIBRARY_PATH: [join(libraries, "lib"), process.env.LD_LIBRARY_PATH].filter(Boolean).join(":"), FONTCONFIG_PATH: join(dirname(executablePath), "fonts") } };
  })().catch((error) => { packaged = undefined; throw error; }));

/** `installed` is a browser already on this computer. Without it, the packaged one is used. */
export async function launchPdfBrowser(installed?: string) {
  const { executablePath, env } = installed ? { executablePath: installed, env: process.env } : await prepare();
  return puppeteer.launch({ executablePath, env, args: chromium.args, headless: true, timeout: 30000 });
}
