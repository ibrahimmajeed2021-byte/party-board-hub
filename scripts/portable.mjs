import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'

const images = {}
for (const dir of ['arcade', 'worlds']) {
  for (const entry of readdirSync('public/' + dir)) {
    if (!entry.endsWith('.webp')) continue
    const path = dir + '/' + entry
    images[path.slice(0, -5)] =
      'data:image/webp;base64,' + readFileSync('public/' + path).toString('base64')
  }
}

const result = await build({
  plugins: [
    {
      name: 'portable-art',
      enforce: 'pre',
      load(id) {
        if (id !== resolve('src/art.js')) return null
        return (
          'const images=' +
          JSON.stringify(images) +
          ';export function artUrl(key){return images[key]}'
        )
      },
    },
  ],
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: 10000000,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = result.output
const chunks = files.filter((file) => file.type === 'chunk')
if (chunks.length !== 1) throw Error('Expected one script')
const css = files
  .find((file) => file.fileName.endsWith('.css'))
  .source.replaceAll(/\/((?:arcade|worlds)\/[\w-]+)\.webp/g, (_, key) => images[key])
const js = chunks[0].code.replaceAll(/<\/script/gi, '<\\/script')
const licenses = [
  'three',
  '@fontsource/lilita-one',
  '@fontsource-variable/nunito',
  'react',
  'react-dom',
  'scheduler',
]
  .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n\n')
const html = readFileSync('index.html', 'utf8')
  .replace(/^\s*<link.*$/gm, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script[^>]*><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace(
    '</body>',
    () => '<script type="text/plain" id="licenses">' + licenses + '</script></body>',
  )
mkdirSync('dist', { recursive: true })
writeFileSync('dist/PartyBoardHub-M8.0.html', html)
