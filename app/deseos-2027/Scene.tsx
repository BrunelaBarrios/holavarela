import { useId } from "react"
import { colors, type Deco, type Item, type Scene } from "./model"
import css from "./wishes.module.css"

const star =
  "M0 -22 Q2 -22 7 -8 L21 -6 Q24 -5 13 5 L14 19 Q14 22 0 14 Q-14 22 -14 19 L-13 5 Q-24 -5 -21 -6 L-7 -8 Q-2 -22 0 -22"
const heart = "M0 20C-45 -10 -14 -32 0 -15C14 -32 45 -10 0 20Z"
const shapes = [
  "M-12 -20 Q-33 0 -12 20H12 Q33 0 12 -20Z",
  "M-16 -23Q0 -28 16 -23V23Q0 28 -16 23Z",
  "M-20 -18H20L18 19H-18Z",
  heart,
]
const skyColors = [
  ["#060e32", "#16417a", "#80c9d4"],
  ["#110e37", "#522e7a", "#f698aa"],
  ["#111735", "#643762", "#ffb66c"],
]
const slots = [
  [225, 104],
  [384, 104],
  [81, 178],
  [504, 179],
  [192, 216],
  [405, 211],
  [140, 122],
  [463, 118],
  [284, 160],
  [348, 195],
  [116, 250],
  [474, 261],
]
const skySlots = [
  [266, 95],
  [416, 170],
  [149, 182],
  [320, 234],
  [506, 100],
  [81, 80],
  [194, 67],
  [368, 48],
  [513, 251],
  [68, 287],
  [224, 284],
  [405, 292],
]
const frac = (i: number) => Math.abs(Math.sin(i * 819.39) * 961.73) % 1

export function Ornament({
  scene,
  d,
  size = 115,
}: {
  scene: Scene
  d: Deco
  size?: number
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const tree = scene === "tree",
    fill = colors[d.color],
    light = colors[d.light]
  const shape = tree ? star : shapes[d.shape]
  const cap = d.shape === 1 ? 23 : d.shape === 2 ? 18 : 20
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="-39 -39 78 78"
      style={{ overflow: "visible" }}
    >
      <defs>
        <radialGradient id={id + "a"}>
          <stop stopColor={tree ? fill : light} stopOpacity=".75" />
          <stop offset="1" stopColor={tree ? fill : light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + "b"} cx="50%" cy="65%" r="69%">
          <stop stopColor="#fffad1" />
          <stop offset=".35" stopColor={light} />
          <stop offset="1" stopColor={fill} />
        </radialGradient>
        <linearGradient id={id + "c"} x2=".7" y2="1">
          <stop stopColor="#fffacb" />
          <stop offset=".45" stopColor={fill} />
          <stop offset="1" stopColor="#ca518b" />
        </linearGradient>
        <clipPath id={id + "d"}>
          <path d={shape} />
        </clipPath>
      </defs>
      {(!tree || d.extra > 0) && (
        <circle r={tree ? 42 : 47} fill={"url(#" + id + "a)"} />
      )}
      <path
        d={shape}
        fill={
          tree && d.pattern !== 3
            ? fill
            : "url(#" + id + (tree ? "c" : "b") + ")"
        }
        stroke="#fff6c3"
        strokeWidth="1.1"
      />
      <g clipPath={"url(#" + id + "d)"}>
        {!tree && (
          <>
            {d.pattern === 4 && (
              <rect
                x="-26"
                y="-28"
                width="52"
                height="55"
                fill={"url(#" + id + "c)"}
                opacity=".5"
              />
            )}
            {[-15, -10, -5, 0, 5, 10, 15].map((y) => (
              <path
                key={y}
                d={"M-25 " + y + "q25 7 50 0"}
                fill="none"
                stroke="#752643"
                opacity={d.pattern === 3 ? 0.45 : 0.17}
                strokeWidth={d.pattern === 3 ? 1.4 : 0.6}
              />
            ))}
            <path
              d="M-9 -26 Q-22 0 -9 26 M9 -26Q22 0 9 26"
              fill="none"
              stroke="#fff"
              opacity=".4"
            />
          </>
        )}
        {(tree ? [2, 4].includes(d.pattern) : d.pattern < 3) &&
          Array.from({ length: 9 }, (_, i) => (
            <g
              key={i}
              transform={
                "translate(" +
                ((i % 3) - 1) * 12 +
                " " +
                (Math.floor(i / 3) - 1) * 12 +
                ") scale(.17)"
              }
              fill={tree ? "#fffbea" : "#9c3543"}
              opacity=".75"
            >
              {(!tree && d.pattern === 1) || (tree && d.pattern === 4) ? (
                [0, 72, 144, 216, 288].map((a) => (
                  <ellipse
                    key={a}
                    cy="-10"
                    rx="6"
                    ry="10"
                    transform={"rotate(" + a + ")"}
                  />
                ))
              ) : (
                <path d={!tree && d.pattern === 2 ? heart : star} />
              )}
            </g>
          ))}
        {tree && d.pattern === 1 && (
          <path
            fill="#fffce0"
            d="M0 -21V2L-21 -5L-7 -8ZM0 2L14 19L12 5L21 -5Z"
          />
        )}
      </g>
      {tree ? (
        d.extra === 2 && (
          <g fill="#fffce3" className={css.twinkle}>
            <path d="M22 -25l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z M-23 4l1 5 5 1-5 1-1 5-1-5-5-1 5-1Z" />
          </g>
        )
      ) : (
        <>
          {d.shape !== 3 &&
            [-cap, cap].map((y) => (
              <rect
                key={y}
                x="-13"
                y={y - 2}
                width="26"
                height="4"
                rx="2"
                fill="#7b4235"
                stroke="#ffd28c"
                strokeWidth=".8"
              />
            ))}
          <g
            transform={"translate(0 " + cap + ")"}
            fill={fill}
            stroke="#ffdc90"
            strokeWidth=".8"
          >
            {d.extra === 1 && <path d="M0 0V7L-3 16H3L0 7" />}
            {d.extra === 2 && <path d="M0 0Q-2 7 -8 13L-4 14L0 3L3 16L7 13Z" />}
            {d.extra === 3 && <path d="M0 0V4L-4 9L0 15L4 9L0 4" />}
          </g>
        </>
      )}
    </svg>
  )
}

function twig(
  x: number,
  y: number,
  a: number,
  length: number,
  level: number,
  seed: number,
): string {
  const u = x + Math.cos(a) * length,
    v = y + Math.sin(a) * length
  const line =
    "M" +
    x.toFixed(1) +
    " " +
    y.toFixed(1) +
    "Q" +
    ((x + u) / 2 + 5).toFixed(1) +
    " " +
    ((y + v) / 2).toFixed(1) +
    " " +
    u.toFixed(1) +
    " " +
    v.toFixed(1)
  return level === 0
    ? line
    : line +
        twig(u, v, a - 0.52, length * 0.68, level - 1, seed + 1) +
        twig(
          u,
          v,
          a + 0.3 + frac(seed) * 0.43,
          length * 0.69,
          level - 1,
          seed + 2,
        )
}
const twigs = slots
  .map(([x, y], i) =>
    twig(x, y, -1.45 + (x - 300) / 340, 23 + frac(i) * 20, 3, i),
  )
  .join("")
const branches = slots
  .map(
    ([x, y], i) =>
      "M" +
      (i % 2 ? 309 : 298) +
      " " +
      (y + 79) +
      "Q" +
      (x * 0.35 + 196) +
      " " +
      (y + 14) +
      " " +
      x +
      " " +
      y,
  )
  .join("")
export function Landscape({ scene, bg }: { scene: Scene; bg: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [top, mid, horizon] = skyColors[bg]
  const tree = scene === "tree"
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 440"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".65" stopColor={mid} />
          <stop offset=".85" stopColor={horizon} />
          <stop offset="1" stopColor={top} />
        </linearGradient>
        <radialGradient id={id + "glow"}>
          <stop stopColor="#ffe6ad" stopOpacity=".62" />
          <stop offset="1" stopColor="#ffc280" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "lake"} x2="0" y2="1">
          <stop stopColor={horizon} />
          <stop offset=".22" stopColor={mid} />
          <stop offset="1" stopColor={top} />
        </linearGradient>
      </defs>
      <rect width="600" height="440" fill={"url(#" + id + "sky)"} />
      <circle cx="546" cy="52" r="74" fill={"url(#" + id + "glow)"} />
      <path d="M552 30a23 23 0 1 0 14 38a25 25 0 0 1-14-38" fill="#fff2cb" />
      {Array.from({ length: 124 }, (_, i) => (
        <circle
          key={i}
          cx={frac(i + 1) * 600}
          cy={frac(i + 342) * 324}
          r={i % 8 === 0 ? 1.6 : 0.85}
          fill="#fff6df"
          opacity={0.32 + frac(i + 62) * 0.66}
          className={i % 8 === 0 ? css.twinkle : ""}
          style={{ animationDelay: -i * 0.73 + "s" }}
        />
      ))}
      <path
        d="M0 304Q73 262 128 302T253 308T377 310Q466 274 504 288T600 280V352H0"
        fill="#222044"
        opacity=".51"
      />
      <path
        d="M0 292Q54 315 111 313T229 337Q379 366 454 320T600 308V353H0"
        fill="#141c40"
      />
      <rect y="347" width="600" height="93" fill={"url(#" + id + "lake)"} />
      {Array.from({ length: 37 }, (_, i) => (
        <g key={i} fill="#ffdf97">
          <circle
            cx={frac(i + 71) * 600}
            cy={344 - frac(i) * 7}
            r={1 + frac(i + 81)}
          />
          <rect
            x={frac(i + 121) * 600}
            y={349 + frac(i + 95) * 68}
            width={5 + frac(i) * 52}
            height="1.2"
            opacity=".43"
          />
        </g>
      ))}
      {tree && (
        <g>
          <path
            d="M0 429 Q126 418 188 386 Q290 342 401 386 Q515 429 600 423V440H0"
            fill="#080e26"
          />
          <path
            d="M225 382Q302 372 285 309Q273 259 202 231Q268 250 285 269Q303 248 277 186L220 125Q279 166 297 208Q303 149 350 111Q302 169 318 225Q362 170 421 177Q344 199 319 272Q388 225 467 253Q390 236 335 287Q283 358 384 381Q310 368 225 382"
            fill="#121331"
          />
          <path
            d={branches}
            stroke="#161632"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path d={twigs} stroke="#282040" strokeWidth="1.9" fill="none" />
          {slots.map(([x, y], i) => (
            <g key={i}>
              {Array.from({ length: 6 }, (_, j) => (
                <g
                  key={j}
                  transform={
                    "translate(" +
                    (x + frac(i * 9 + j) * 65 - 32) +
                    " " +
                    (y - frac(i * 23 + j) * 43) +
                    ")"
                  }
                >
                  <circle r="10" fill={"url(#" + id + "glow)"} />
                  <circle r="1.65" fill="#fff0bc" />
                </g>
              ))}
            </g>
          ))}
        </g>
      )}
      <path
        d="M0 350 Q66 391 156 415L239 440H0 M600 348Q566 397 399 440H600"
        fill="#060d25"
      />
      {Array.from({ length: 24 }, (_, i) => (
        <circle
          key={i}
          cx={frac(i + 54) * 600}
          cy={372 + frac(i + 78) * 66}
          r={frac(i + 56) * 2 + 1}
          fill="#ffdd96"
          className={css.twinkle}
          style={{ animationDelay: -i * 0.3 + "s" }}
        />
      ))}
    </svg>
  )
}
export function SceneView({
  scene,
  bg,
  items,
  onPick,
  fresh,
  preview = false,
}: {
  scene: Scene
  bg: number
  items: Item[]
  onPick?: (item: Item) => void
  fresh?: string
  preview?: boolean
}) {
  const tree = scene === "tree"
  return (
    <div className={css.scene}>
      <Landscape scene={scene} bg={bg} />
      {items.map((item, i) => {
        const [x, y] = (tree ? slots : skySlots)[i]
        const d = item.decoration
        const art = (
          <span
            className={tree ? css.swing : css.float}
            style={{ animationDelay: -i * 0.7 + "s" }}
          >
            {tree && (
              <span
                className={css.thread}
                style={{ background: colors[d.light] }}
              />
            )}
            <Ornament scene={scene} d={d} size={78} />
            {item.seen && <span className={css.check}>✓</span>}
          </span>
        )
        const style = {
          left: x / 6 + "%",
          top: (y + (tree ? 36 : 0)) / 4.4 + "%",
        }
        const cls =
          css.slot +
          " " +
          (fresh === item.id ? (tree ? css.drop : css.rise) : "")
        return onPick && !preview ? (
          <button
            key={item.id}
            type="button"
            style={style}
            className={cls}
            onClick={() => onPick(item)}
            aria-label={
              "Deseo " + (i + 1) + (item.seen ? ", leído" : ", sin leer")
            }
          >
            {art}
          </button>
        ) : (
          <span key={item.id} className={cls} style={style}>
            {art}
          </span>
        )
      })}
    </div>
  )
}
