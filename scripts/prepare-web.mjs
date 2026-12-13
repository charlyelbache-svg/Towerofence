import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(projectRoot, 'www');
const requiredFiles = ['index.html', 'game.js', 'styles.css'];

for (const file of requiredFiles) {
  const fullPath = path.join(projectRoot, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Falta el archivo obligatorio: ${file}`);
  }
}

const assetsDir = path.join(projectRoot, 'assets');
if (!fs.existsSync(assetsDir) || !fs.statSync(assetsDir).isDirectory()) {
  throw new Error('No se encontró la carpeta assets/. Debes conservarla en la raíz del repositorio.');
}

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });

for (const file of requiredFiles) {
  fs.copyFileSync(path.join(projectRoot, file), path.join(webDir, file));
}

fs.cpSync(assetsDir, path.join(webDir, 'assets'), { recursive: true });
console.log('Web preparada en www/: archivos del juego y assets/ copiados sin modificar el repositorio.');
