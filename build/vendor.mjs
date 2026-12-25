// The plain JavaScript mesh decoder is used on purpose: it also runs where WebAssembly is blocked.
// one file with Three.js, its glTF loader and the mesh decoder, so the game runs without a CDN
import { build } from 'esbuild'
await build({ stdin: { contents: "export * from 'three'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; export { MeshoptDecoder } from './node_modules/meshoptimizer/meshopt_decoder_reference.js'", resolveDir: '.' }, bundle: true, minify: true, format: 'esm', outfile: 'public/vendor/three.min.js', legalComments: 'eof' })
