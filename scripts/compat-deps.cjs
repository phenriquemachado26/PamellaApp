// Adaptadores para os consumidores antigos do Expo SDK 54. Remover ao atualizar o SDK.
// Falha em caso de mudança de assinatura para não aplicar uma modificação ambígua.
const fs = require('node:fs');
const path = require('node:path');

function adapt(file, before, after) {
  const target = path.join(__dirname, '..', 'node_modules', file);
  if (!fs.existsSync(target)) return; // instalação parcial de workspaces
  const source = fs.readFileSync(target, 'utf8');
  if (source.includes(after)) return;
  if (source.split(before).length !== 2) throw new Error('Revisar adaptador de ' + file);
  fs.writeFileSync(target, source.replace(before, after));
}

// image-size 2 aceita bytes. Metro também passa um caminho no carregamento de assets.
adapt('metro/src/Assets.js', '(0, _imageSize.default)(isImageInput)',
  '(0, _imageSize.default)(typeof isImageInput === "string" ? _fs.default.readFileSync(isImageInput) : isImageInput)');
// decode-uri-component 0.5 publica a função como export default.
adapt('query-string/index.js', "const decodeComponent = require('decode-uri-component');",
  "const decodeModule = require('decode-uri-component');\nconst decodeComponent = decodeModule.default || decodeModule;");
// glob 15 já retorna uma Promise. rimraf 3 ainda usa callback.
adapt('test-exclude/index.js', "const glob = promisify(require('glob'));",
  "const glob = require('glob').glob;");
adapt('rimraf/rimraf.js', 'glob(p, options.glob, afterGlob)',
  'glob.glob(p, options.glob).then(files => afterGlob(null, files), afterGlob)');
