// Render the same original illustrations used in the live preview.
const ts = require("typescript"),
  fs = require("node:fs"),
  React = require("react"),
  { renderToStaticMarkup } = require("react-dom/server"),
  sharp = require("sharp")
function load(path) {
  const code = ts.transpileModule(
    fs.readFileSync("app/deseos-2027/" + path, "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    },
  ).outputText
  const exp = {}
  new Function("exports", "require", code)(exp, (k) =>
    k === "./model"
      ? load("model.ts")
      : k.endsWith(".css")
        ? { default: {} }
        : require(k),
  )
  return exp
}
const { Landscape, Ornament } = load("Scene.tsx")
const render = (component, props) =>
  renderToStaticMarkup(React.createElement(component, props))
    .replaceAll(/<svg[^>]*>|<\/svg>/g, "")
    .replaceAll('id="_R_0_', 'id="_R_0_')
const landscape = render(Landscape, { scene: "tree", bg: 1 })
const points = [
  [225, 140],
  [384, 140],
  [81, 214],
  [504, 215],
  [192, 252],
  [405, 247],
  [140, 158],
  [463, 154],
  [284, 196],
  [348, 231],
  [116, 286],
  [474, 297],
]
const art =
  landscape +
  points
    .map(([x, y], i) => {
      const sky = i === 2 || i === 3 || i === 10 || i === 11
      const body = render(Ornament, {
        scene: sky ? "sky" : "tree",
        d: {
          color: [0, 1, 2, 0, 3, 0][i % 6],
          light: 6,
          shape: i % 3,
          pattern: i % 3,
          extra: 1,
        },
      }).replaceAll(/(id="|url\(#)/g, "$1art" + i)
      return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ')">' +
        (sky ? "" : '<path d="M0 -36V-20" stroke="#ffdf9c"/>') +
        body +
        "</g>"
      )
    })
    .join("")
const svg = (w, h, content) =>
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      " " +
      h +
      '">' +
      content +
      "</svg>",
  )
const poster =
  '<rect width="1200" height="630" fill="#0d1433"/><g transform="translate(410 0) scale(1.44)">' +
  art +
  '</g><defs><linearGradient id="fade"><stop offset=".5" stop-color="#0d1433"/><stop offset=".65" stop-color="#0d1433" stop-opacity="0"/></linearGradient></defs><rect width="1200" height="630" fill="url(#fade)"/><g fill="#fff6e7" font-family="Georgia,serif" x="62"><text x="62" y="115" font-family="Arial" font-weight="bold" font-size="32" fill="#8beccf">Hola Varela!</text><text x="62" y="271" font-size="101">Un <tspan font-style="italic" fill="#ffdb96">2027</tspan></text><text x="62" y="375" font-size="79">lleno de deseos</text><text x="62" y="510" font-family="Arial" font-size="32" fill="#ffdb96">Dejá tu mensaje para Año Nuevo</text></g>'
Promise.all([
  sharp(svg(600, 440, art))
    .jpeg({ quality: 91 })
    .toFile("public/paisaje-deseos.jpg"),
  sharp(svg(1200, 630, poster))
    .jpeg({ quality: 94 })
    .toFile("public/deseos-2027.jpg"),
]).catch((err) => {
  console.error(err)
  process.exitCode = 1
})
