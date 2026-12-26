// Compiles a few app files so tests can render components with sample data,
// without a second full build of the site.
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const FILES = ["record.ts", "useNow.ts", "RecordStatus.tsx", "RecordChanges.tsx"];
const root = fileURLToPath(new URL("../../", import.meta.url));

export async function loadReaderView() {
  const cache = join(root, "node_modules/.cache");
  await mkdir(cache, { recursive: true });
  const dir = await mkdtemp(join(cache, "render-"));
  try {
    for (const name of FILES) {
      const source = await readFile(join(root, "app", name), "utf8");
      const { outputText } = ts.transpileModule(source, { fileName: name, compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
      await writeFile(join(dir, name.replace(/\.tsx?$/, ".mjs")), outputText.replace(/from "(\.\/\w+)"/g, 'from "$1.mjs"'));
    }
    const modules = await Promise.all(FILES.map((name) => import(pathToFileURL(join(dir, name.replace(/\.tsx?$/, ".mjs"))).href)));
    return Object.assign({}, ...modules);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export const render = (component, props) => renderToStaticMarkup(createElement(component, props));
