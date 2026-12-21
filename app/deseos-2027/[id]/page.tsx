import { notFound } from "next/navigation"
import { buildPageMetadata } from "../../lib/seo"
import { title, shareText, root } from "../model"
import Wishes from "../Wishes"
type Props = { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props) {
  const { id } = await params
  return buildPageMetadata({
    path: root + "/" + id,
    title,
    description: shareText,
    image: "/deseos-2027.jpg",
    noIndex: true,
  })
}
export default async function Page({ params }: Props) {
  const { id } = await params
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
      id,
    )
  )
    notFound()
  return <Wishes key={id} id={id} />
}
