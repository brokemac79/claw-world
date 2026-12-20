import { catalogue } from './catalogue.js'
// Only browser modules. Never serve server-side adapters or arbitrary files.
export const assets = {
  ...Object.fromEntries(catalogue.map((d) => ['/atelier/thumbs/' + d.id + '.webp', 'image/webp'])),
  '/atelier/windows.webp': 'image/webp',
  '/atelier/winter.webp': 'image/webp',
  '/atelier': 'text/html',
  '/atelier/style.css': 'text/css',
  ...Object.fromEntries(
    'app away yesterday london wings visual house illustrated horizon winter-print replay shift rewind rewind-player rounds connect blueprint folio catalogue events compare follow incidents sample workshop stage gifts postcard snow finder'
      .split(' ')
      .map((k) => ['/atelier/' + k + '.js', 'text/javascript']),
  ),
}
