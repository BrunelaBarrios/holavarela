import { buildPageMetadata } from "../lib/seo"
import { title, intro, root } from "./model"
import Wishes from "./Wishes"

export const metadata = buildPageMetadata({
  path: root,
  title,
  description: intro,
  image: "/deseos-2027.jpg",
})
export default function Page() {
  return <Wishes />
}
