// dist/ 에 확장 파일을 만든다. --zip 이면 웹스토어 업로드용 zip까지.
import { build } from 'esbuild';
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('static', 'dist', { recursive: true });
const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
manifest.version = pkg.version; // package.json 버전 하나로 관리
writeFileSync('dist/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
const common = { bundle: true, minify: true, legalComments: 'none', target: 'chrome111', platform: 'browser', logLevel: 'warning' };
await build({ ...common, format: 'esm', entryPoints: { background: 'src/background.js', popup: 'src/ui/popup.js', approve: 'src/ui/approve.js' }, outdir: 'dist' });
await build({ ...common, format: 'iife', entryPoints: { content: 'src/content.js', inpage: 'src/inpage.js' }, outdir: 'dist' });
if (process.argv.includes('--zip')) {
  const out = `ieum-extension-${pkg.version}.zip`;
  rmSync(out, { force: true });
  execFileSync('zip', ['-qrX', `../${out}`, '.'], { cwd: 'dist' });
  console.log(out);
}
