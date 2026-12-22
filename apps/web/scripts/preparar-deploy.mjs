import { cp, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const raiz = new URL("../", import.meta.url);
const build = new URL(".next/", raiz);
const standalone = new URL("standalone/apps/web/", build);

for (const caminho of [
  "BUILD_ID",
  "routes-manifest.json",
  "required-server-files.json",
  "standalone/apps/web/server.js",
]) {
  const arquivo = await stat(new URL(caminho, build)).catch((erro) => {
    if (erro.code !== "ENOENT") throw erro;
    throw new Error(`Artefato do Next.js ausente: .next/${caminho}`);
  });
  if (!arquivo.isFile() || arquivo.size === 0) {
    throw new Error(`Artefato do Next.js inválido: .next/${caminho}`);
  }
}

// O rastreamento do Next 15 omite os exports module-sync usados pelo Node 22.
for(const name of ["async-function","generator-function"]){
  const path = "node_modules/"+name+"/require.mjs";
  await cp(new URL("../../"+path,raiz),new URL("standalone/"+path,build));
}

await Promise.all([
  cp(fileURLToPath(new URL("public/", raiz)), fileURLToPath(new URL("public/", standalone)), { recursive: true }),
  cp(fileURLToPath(new URL("static/", build)), fileURLToPath(new URL(".next/static/", standalone)), { recursive: true }),
]);

console.log("Artefato verificado em .next/standalone/apps/web, com public e .next/static.");
