import { copyFile, mkdir, rm } from 'node:fs/promises';

const files = ['index.html', 'app.js', 'cliente.html', 'portal.html', 'config.js', 'logo.png', 'icon-192.png', 'icon-512.png', 'indices.json', 'manifest.webmanifest', 'sw.js', '_headers'];
const nested = ['core/plataforma.js', 'modules/plataforma.js', 'modules/tarefas.js', 'modules/portal.js', 'modules/obras.js', 'modules/qualidade.js', 'modules/compras.js', 'modules/orcamento.js', 'modules/cef.js', 'modules/vistorias.js', 'modules/escritorio.js', 'modules/metodos.js', 'modules/referenciais.js'];

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const file of files) await copyFile(file, `dist/${file}`);
for (const file of nested) { await mkdir(`dist/${file.split('/')[0]}`, { recursive: true }); await copyFile(file, `dist/${file}`); }
console.log('dist pronto: ' + files.concat(nested).join(', '));
