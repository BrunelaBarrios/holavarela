"use client"

import { useEffect, useRef } from "react"
import { X } from "lucide-react"
import styles from "./ChristmasGreeting.module.css"

const storageKey = "hola-varela-saludo-navidad"
let lastShown = ""

export function ChristmasGreeting() {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const timer = window.setTimeout(() => {
      const today = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Montevideo",
      }).format(new Date())
      if (today.slice(5, 7) !== "12" || today === lastShown) return
      if (document.hidden || window.location.hash || document.querySelector('dialog[open], [aria-modal="true"], button[aria-label="Cerrar detalle"]')) return
      try {
        if (localStorage.getItem(storageKey) === today) return
      } catch { /* Keep the visit in memory when storage is unavailable. */ }
      dialog.showModal()
      dialog.setAttribute("aria-modal", "true")
      lastShown = today
      try { localStorage.setItem(storageKey, today) } catch { /* Already saved in memory. */ }
    }, 500)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-1 overflow-hidden">
        {[[6, 12], [39, 10], [66, 28], [86, 16], [94, 57], [75, 73], [56, 88]].map(([x, y], i) => (
          <span key={x} className={styles.spark} style={{ left: x + "%", top: y + "%", animationDelay: -i * 0.63 + "s" }} />
        ))}
      </div>
      <dialog ref={ref} role="dialog" aria-labelledby="christmas-title"
        onClose={event => event.currentTarget.removeAttribute("aria-modal")}
        className={styles.card}>
        <form method="dialog" className="p-6 sm:p-9">
          <button aria-label="Cerrar saludo navideño" className="absolute right-2 top-2 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/10">
            <X size={21} />
          </button>
          <svg aria-hidden="true" viewBox="0 0 220 144" className="mx-auto mb-3 w-48 max-h-[24dvh]">
            <g fill="#ffe19a">
              <path d="M110 1l4 9 10 1-8 7 2 10-8-5-9 5 2-10-7-7 10-1Z"/>
              <path d="M49 31l2 8 7 2-7 2-2 8-2-8-7-2 7-2ZM168 49l3 10 8 2-8 2-3 10-2-10-8-2 8-2Z"/>
              <circle cx="68" cy="66" r="2"/><circle cx="152" cy="30" r="2"/>
            </g>
            <path fill="#c89851" d="M103 113h14v24h-14z"/>
            <path fill="#10916c" d="M110 54 55 120Q110 136 165 120Z"/>
            <path fill="#22b787" d="M110 36 68 89Q110 103 152 89Z"/>
            <path fill="#57dba6" d="M110 21 81 61Q110 72 139 61Z"/>
            <path stroke="#ffe098" strokeWidth="2" fill="none" d="M90 51Q97 60 127 44M80 76Q104 89 138 72M69 104Q102 119 147 99"/>
            <g fill="#ff6764"><circle cx="105" cy="54" r="4"/><circle cx="125" cy="79" r="5"/><circle cx="94" cy="111" r="5"/></g>
            <rect x="42" y="110" width="39" height="30" rx="3" fill="#e94d50"/>
            <rect x="139" y="101" width="35" height="39" rx="3" fill="#ffd47d"/>
            <path stroke="#ffe8a9" strokeWidth="5" d="M61 110v30M40 115h43"/>
            <path stroke="#dc454b" strokeWidth="5" d="M156 101v39M137 107h39"/>
            <path fill="none" stroke="#ffdc91" strokeWidth="3" d="M61 110c-26-3-11-22 0 0 10-22 25-3 0 0"/>
          </svg>
          <h2 id="christmas-title" className="font-serif text-4xl font-bold text-[#ffe2a0]">¡Felices Fiestas,<br />Varela!</h2>
          <p className="mt-4 text-base leading-6 text-balance">Que esta Navidad nos encuentre más unidos que nunca. Gracias por ser parte de nuestra comunidad. ❤️</p>
          <p className="my-5 text-sm italic text-emerald-100">Con cariño, el equipo de Hola Varela</p>
          <button className="w-full cursor-pointer rounded-full bg-[#ffdf97] py-3 font-bold text-emerald-950 hover:bg-amber-100">Seguir explorando</button>
        </form>
      </dialog>
    </>
  )
}
