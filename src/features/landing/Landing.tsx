import { useState, useEffect, useRef, type ElementType } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Shield,
  Sparkles,
  Wrench,
  ChevronLeft,
  ChevronRight,
  X,
  Edit3,
  Lock,
  Unlock,
  Calendar,
  Phone,
  Check,
  MapPin,
  Clock,
} from "lucide-react"
import { listPublicServices, requestAppointment } from "./api"
import { signInAdmin } from "../auth/api"

// ─── Types ───────────────────────────────────────────────────────────────────

interface Package {
  id: string
  name: string
  price: string
  description: string
}

interface ServiceCard {
  id: string
  icon: "Shield" | "Sparkles" | "Wrench"
  title: string
  description: string
  accentColor: string
  packages: Package[]
}

interface HourRow {
  day: string
  hours: string
  open: boolean
}

interface SiteData {
  clinicName: string
  tagline: string
  phone: string
  address: string
  mapUrl: string
  hours: HourRow[]
  cards: ServiceCard[]
}

// ─── Default content ──────────────────────────────────────────────────────────

const DEFAULT_DATA: SiteData = {
  clinicName: "Axial Dental",
  tagline:
    "Tu sonrisa, nuestra pasión. Cuidado dental de excelencia en un ambiente sereno y profesional.",
  phone: "+52 618 --- ----",
  address: "Av. Insurgentes Sur 1234, Col. Del Valle, CDMX",
  mapUrl:
    "https://www.openstreetmap.org/export/embed.html?bbox=-99.1860%2C19.3650%2C-99.1560%2C19.3850&layer=mapnik&marker=19.3750%2C-99.1710",
  hours: [
    { day: "Lunes – Viernes", hours: "8:00 – 19:00", open: true },
    { day: "Sábado", hours: "9:00 – 15:00", open: true },
    { day: "Domingo", hours: "Cerrado", open: false },
  ],
  cards: [
    {
      id: "health",
      icon: "Shield",
      title: "Salud y Prevención",
      description:
        "Invertir en prevención es la decisión más inteligente para tu sonrisa a largo plazo.",
      accentColor: "#2457F5",
      packages: [
        {
          id: "p1",
          name: "Limpieza",
          price: "600",
          description: "Eliminación de sarro, placa y pulido dental.",
        },
        {
          id: "p2",
          name: "Guarda oclusal",
          price: "600",
          description:
            "Protección personalizada para bruxismo y desgaste dental.",
        },
        {
          id: "p3",
          name: "Tratamiento periodontal",
          price: "1,500",
          description:
            "Atención especializada para recuperar la salud de las encías.",
        },
        {
          id: "p4",
          name: "Extracción",
          price: "800 – 2,500",
          description:
            "Extracción dental con valoración previa según complejidad.",
        },
      ],
    },
    {
      id: "aesthetic",
      icon: "Sparkles",
      title: "Estética y Diseño",
      description:
        "Transformamos tu sonrisa con tratamientos que realzan tu belleza natural y confianza.",
      accentColor: "#C7E7EC",
      packages: [
        {
          id: "p5",
          name: "Blanqueamiento",
          price: "2,500",
          description:
            "Tratamiento profesional para aclarar y renovar tu sonrisa.",
        },
        {
          id: "p6",
          name: "Carillas de resina",
          price: "1,000 – 2,000",
          description:
            "Diseño estético en resina para mejorar forma, tamaño y color.",
        },
        {
          id: "p7",
          name: "Resinas",
          price: "1,000",
          description:
            "Restauraciones estéticas para reparar caries o fracturas.",
        },
      ],
    },
    {
      id: "correction",
      icon: "Wrench",
      title: "Corrección y Restauración",
      description:
        "Devolvemos funcionalidad y armonía a tu mordida con tratamientos de precisión.",
      accentColor: "#E8F0F1",
      packages: [
        {
          id: "p8",
          name: "Endodoncia",
          price: "3,500",
          description: "Tratamiento para conservar piezas con daño pulpar.",
        },
        {
          id: "p9",
          name: "Prótesis fija",
          price: "4,500",
          description: "Restauración fija para recuperar función y estética.",
        },
        {
          id: "p10",
          name: "Prótesis removible",
          price: "3,000",
          description:
            "Solución removible personalizada para reemplazar piezas.",
        },
        {
          id: "p11",
          name: "Brackets",
          price: "5,000",
          description:
            "Tratamiento de ortodoncia para alinear dientes y mordida.",
        },
        {
          id: "p12",
          name: "Implantes",
          price: "25,000",
          description: "Reemplazo dental con implante de alta precisión.",
        },
      ],
    },
  ],
}

const HERO_IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1400&h=900&fit=crop&auto=format",
    alt: "Moderno consultorio dental con equipamiento de última generación",
  },
  {
    url: "https://images.unsplash.com/photo-1663755781620-b9b8fdbdead5?w=1400&h=900&fit=crop&auto=format",
    alt: "Atención dental profesional y personalizada",
  },
  {
    url: "https://images.unsplash.com/photo-1629909615184-74f495363b67?w=1400&h=900&fit=crop&auto=format",
    alt: "Sillón dental moderno en ambiente sereno",
  },
  {
    url: "https://images.unsplash.com/photo-1629909613638-0e4a1fad8f81?w=1400&h=900&fit=crop&auto=format",
    alt: "Consultorio dental limpio y luminoso",
  },
]

const IconMap = { Shield, Sparkles, Wrench }

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadData(): SiteData {
  try {
    const raw = localStorage.getItem("axial-dental-v2")
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SiteData>
      return {
        ...DEFAULT_DATA,
        ...saved,
        hours: saved.hours ?? DEFAULT_DATA.hours,
        cards: saved.cards ?? DEFAULT_DATA.cards,
      }
    }
  } catch {
    localStorage.removeItem("axial-dental-v2")
  }
  return DEFAULT_DATA
}

function persist(data: SiteData) {
  try {
    localStorage.setItem("axial-dental-v2", JSON.stringify(data))
  } catch {
    // The landing continues with in-memory data if browser storage is unavailable.
  }
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function Landing({
  onEnterAdmin,
}: {
  onEnterAdmin: () => void
}) {
  const [data, setData] = useState<SiteData>(loadData)
  const [adminMode, setAdminMode] = useState(false)
  const [showPin, setShowPin] = useState(false)
  const [adminEmail, setAdminEmail] = useState("")
  const [adminPassword, setAdminPassword] = useState("")
  const [loginError, setLoginError] = useState("")
  const [loggingIn, setLoggingIn] = useState(false)
  const [slide, setSlide] = useState(0)
  const [selectedCard, setSelectedCard] = useState<ServiceCard | null>(null)
  const [showAppointmentForm, setShowAppointmentForm] = useState(false)
  const [appointmentService, setAppointmentService] = useState("")
  const [textEdit, setTextEdit] = useState<{
    label: string
    value: string
    save: (v: string) => void
  } | null>(null)
  const [pkgEdit, setPkgEdit] = useState<{
    cardId: string
    pkg: Package
  } | null>(null)
  const [hoursEdit, setHoursEdit] = useState<HourRow | null>(null)
  const [hoursIdx, setHoursIdx] = useState<number>(-1)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    persist(data)
  }, [data])

  useEffect(() => {
    listPublicServices()
      .then((catalog) => {
        if (!catalog.length) return
        const byName = new Map(
          catalog.map((service) => [service.name, service]),
        )
        setData((current) => ({
          ...current,
          cards: current.cards.map((card) => ({
            ...card,
            packages: card.packages.map((pkg) => {
              const service = byName.get(pkg.name)
              if (!service) return pkg
              const price = service.maxPrice
                ? `${service.minPrice.toLocaleString("es-MX")} – ${service.maxPrice.toLocaleString("es-MX")}`
                : service.minPrice.toLocaleString("es-MX")
              return { ...pkg, price }
            }),
          })),
        }))
      })
      .catch(() => {
        // Cached official prices remain visible if the public catalog is offline.
      })
  }, [])

  // Auto-advance hero
  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(
      () => setSlide((s) => (s + 1) % HERO_IMAGES.length),
      5000,
    )
  }
  useEffect(() => {
    startTimer()
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const goNext = () => {
    setSlide((s) => (s + 1) % HERO_IMAGES.length)
    startTimer()
  }
  const goPrev = () => {
    setSlide((s) => (s - 1 + HERO_IMAGES.length) % HERO_IMAGES.length)
    startTimer()
  }

  // Admin authentication
  const handleAdminToggle = () => {
    if (adminMode) {
      setAdminMode(false)
    } else {
      setShowPin(true)
      setAdminPassword("")
      setLoginError("")
    }
  }

  const submitPin = async () => {
    setLoginError("")
    setLoggingIn(true)
    try {
      await signInAdmin(adminEmail, adminPassword)
      setShowPin(false)
      onEnterAdmin()
    } catch (cause) {
      setLoginError(
        cause instanceof Error
          ? cause.message
          : "No fue posible iniciar sesión",
      )
    } finally {
      setLoggingIn(false)
    }
  }

  // Helpers
  const updateCard = (id: string, patch: Partial<ServiceCard>) =>
    setData((d) => ({
      ...d,
      cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }))

  const updatePkg = (cardId: string, pkg: Package) =>
    setData((d) => ({
      ...d,
      cards: d.cards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              packages: c.packages.map((p) => (p.id === pkg.id ? pkg : p)),
            }
          : c,
      ),
    }))

  const openTextEdit = (
    label: string,
    value: string,
    save: (v: string) => void,
  ) => {
    if (!adminMode) return
    setTextEdit({ label, value, save })
  }

  // Editable text helper
  const E = ({
    value,
    save,
    className = "",
    as: Tag = "span",
  }: {
    value: string
    save: (v: string) => void
    className?: string
    as?: ElementType
  }) => (
    <Tag
      className={`${className} ${
        adminMode
          ? "cursor-pointer rounded transition-all hover:ring-2 hover:ring-[#2457F5] hover:ring-offset-1"
          : ""
      }`}
      onClick={() => openTextEdit("Editar texto", value, save)}
    >
      {value}
      {adminMode && (
        <Edit3 size={10} className="inline ml-1 opacity-40 align-middle" />
      )}
    </Tag>
  )

  return (
    <div
      className="landing-shell min-h-screen overflow-x-hidden"
      style={{ background: "#FBF9F1", color: "#2F3E3C" }}
    >
      {/* Admin banner */}
      <AnimatePresence>
        {adminMode && (
          <motion.div
            initial={{ y: -44 }}
            animate={{ y: 0 }}
            exit={{ y: -44 }}
            className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 py-2.5 text-xs font-semibold"
            style={{ background: "#2457F5", color: "#FFFFFF" }}
          >
            <Edit3 size={12} />
            Modo Admin activo — toca cualquier texto para editarlo
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Hero Slider ─────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden"
        style={{ height: "65vh", minHeight: 420 }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={slide}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
            className="absolute inset-0 bg-[#E7E9E3]"
          >
            <img
              src={HERO_IMAGES[slide].url}
              alt={HERO_IMAGES[slide].alt}
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(160deg, rgba(47,62,60,0.18) 0%, rgba(47,62,60,0.62) 100%)",
              }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Top bar */}
        <div
          className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 md:px-10"
          style={{ paddingTop: adminMode ? 52 : 24 }}
        >
          <E
            value={data.clinicName}
            save={(v) => setData((d) => ({ ...d, clinicName: v }))}
            as="h1"
            className="text-xl md:text-2xl font-semibold tracking-wide text-white"
          />
          <a
            href={`tel:${data.phone.replace(/\s/g, "")}`}
            className="flex items-center gap-2 text-white/85 text-sm font-medium hover:text-white transition-colors min-h-[48px]"
          >
            <Phone size={15} />
            <E
              value={data.phone}
              save={(v) => setData((d) => ({ ...d, phone: v }))}
              className="text-sm"
            />
          </a>
        </div>

        {/* Hero copy */}
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
          >
            <p className="text-white/75 text-xs uppercase tracking-[0.3em] font-medium mb-3">
              Bienvenido a
            </p>
            <h2 className="font-serif text-white text-4xl md:text-5xl lg:text-6xl mb-5 leading-tight">
              Axial <em>Dental</em>
            </h2>
            <E
              value={data.tagline}
              save={(v) => setData((d) => ({ ...d, tagline: v }))}
              as="p"
              className="text-white/80 text-sm md:text-base max-w-sm md:max-w-md leading-relaxed"
            />
          </motion.div>
        </div>

        {/* Slider arrows */}
        <button
          onClick={goPrev}
          className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center hover:bg-white/25 transition-colors text-white"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          onClick={goNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center hover:bg-white/25 transition-colors text-white"
        >
          <ChevronRight size={20} />
        </button>

        {/* Dots */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex gap-2.5">
          {HERO_IMAGES.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setSlide(i)
                startTimer()
              }}
              className={`rounded-full transition-all duration-300 ${
                i === slide ? "w-7 h-2 bg-white" : "w-2 h-2 bg-white/45"
              }`}
            />
          ))}
        </div>
      </section>

      {/* Cards de Servicios */}
      <section className="relative z-20 -mt-16 pb-16">
        <div className="max-w-7xl mx-auto flex gap-6 overflow-x-auto justify-start lg:justify-center px-4 md:px-8 pb-4 snap-x">
          {data.cards.map((card) => {
            const Icon = IconMap[card.icon]
            return (
              <article
                key={card.id}
                className="snap-start flex-none w-[310px] md:w-[340px] rounded-3xl p-6 bg-[#E7E9E3] shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                    style={{ background: card.accentColor }}
                  >
                    <Icon
                      size={20}
                      className={
                        card.accentColor === "#2457F5"
                          ? "text-white"
                          : "text-[#2F3E3C]"
                      }
                    />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{card.title}</h3>
                  <p className="text-xs text-[#2F3E3C]/70 leading-relaxed mb-4">
                    {card.description}
                  </p>
                  <div className="space-y-2 mb-5">
                    {card.packages.slice(0, 4).map((pkg) => (
                      <div
                        key={pkg.id}
                        className="flex justify-between text-sm py-1 border-b border-[#2F3E3C]/10"
                      >
                        <span className="font-medium">{pkg.name}</span>
                        <span className="font-bold tabular-nums">
                          ${pkg.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setSelectedCard(card)}
                  className="w-full py-3 rounded-2xl text-sm font-semibold bg-[#2457F5] text-white hover:bg-[#1e47cc] transition-colors mt-2"
                >
                  Ver paquetes y agendar
                </button>
              </article>
            )
          })}
        </div>
      </section>

      {/* Horarios y Ubicación */}
      <section className="px-4 md:px-8 pb-20">
        <div className="max-w-5xl mx-auto rounded-3xl overflow-hidden bg-[#E7E9E3] shadow-md grid md:grid-cols-2">
          {/* Contenedor del Mapa */}
          <div className="relative min-h-[320px] w-full">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d910.9428332814183!2d-104.65160073041874!3d24.039127523442275!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x869bb7d0ecdbbe37%3A0xb0460762e498cb8!2sPedro%20%C3%81vila%20Nevarez%20605%2C%20Armando%20del%20Castillo%20Franco%2C%2034214%20Durango%2C%20Dgo.!5e0!3m2!1ses!2smx!4v1790912035799!5m2!1ses!2smx"
              className="w-full h-full min-h-[320px] border-0"
              title="Mapa de ubicación de Axial Dental"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
            {/* Badge flotante con la dirección exacta */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center gap-2 p-3 rounded-2xl bg-[#FBF9F1]/95 backdrop-blur-sm shadow-sm z-10">
              <MapPin size={16} className="text-[#2457F5] flex-none" />
              <span className="text-xs font-medium text-[#2F3E3C]">
                Pedro Ávila Nevarez 605, Col. Armando del Castillo Franco,
                Durango, Dgo.
              </span>
            </div>
          </div>

          {/* Lado Derecho: Horarios y Botones */}
          <div className="p-6 md:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-xl bg-[#C7E7EC] flex items-center justify-center">
                  <Clock size={16} className="text-[#2F3E3C]" />
                </div>
                <h3 className="font-semibold text-base">Horario de atención</h3>
              </div>

              <div className="space-y-2 mb-6">
                {data.hours.map((row, i) => (
                  <div
                    key={i}
                    className="flex justify-between py-2 text-sm border-b border-[#2F3E3C]/10"
                  >
                    <span className="font-medium">{row.day}</span>
                    <span
                      className={`font-semibold ${
                        row.open ? "text-[#2F3E3C]" : "opacity-40"
                      }`}
                    >
                      {row.hours}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={`tel:${data.phone.replace(/\s/g, "")}`}
                className="w-full py-3 rounded-2xl font-semibold text-sm bg-[#2457F5] text-white flex items-center justify-center gap-2 hover:bg-[#1e47cc] transition-colors"
              >
                <Phone size={16} /> Llamar ahora
              </a>

              <a
                href="https://maps.google.com/?q=Pedro+Ávila+Nevarez+605,+Armando+del+Castillo+Franco,+Durango"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-2xl font-semibold text-sm border border-[#2F3E3C]/20 text-[#2F3E3C] bg-transparent flex items-center justify-center gap-2 hover:bg-[#2F3E3C]/5 transition-colors"
              >
                <MapPin size={16} /> Cómo llegar
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer strip ─────────────────────────────────────────────── */}
      <footer
        className="text-center py-6 text-xs opacity-40"
        style={{ borderTop: "1px solid #E8F0F1" }}
      >
        © 2026 {data.clinicName} · Todos los derechos reservados
      </footer>

      {/* ── Pricing / Schedule Modal ─────────────────────────────────── */}
      <AnimatePresence>
        {selectedCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4"
            style={{
              background: "rgba(47,62,60,0.45)",
              backdropFilter: "blur(6px)",
            }}
            onClick={() => setSelectedCard(null)}
          >
            <motion.div
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 320 }}
              className="w-full max-w-lg rounded-3xl overflow-hidden"
              style={{ background: "#FBF9F1" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div
                className="flex items-center justify-between px-6 py-5"
                style={{ borderBottom: "1px solid #E8F0F1" }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-none"
                    style={{ background: selectedCard.accentColor }}
                  >
                    {(() => {
                      const Icon = IconMap[selectedCard.icon]
                      return (
                        <Icon
                          size={17}
                          style={{
                            color:
                              selectedCard.accentColor === "#2457F5"
                                ? "#FFFFFF"
                                : "#2F3E3C",
                          }}
                        />
                      )
                    })()}
                  </div>
                  <div>
                    <h2 className="font-semibold text-base">
                      {selectedCard.title}
                    </h2>
                    <p className="text-xs opacity-50 mt-0.5">
                      {selectedCard.packages.length} paquetes disponibles
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedCard(null)}
                  className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#E7E9E3] transition-colors flex-none"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Package list */}
              <div className="px-6 py-5 space-y-3 max-h-[50vh] overflow-y-auto">
                {selectedCard.packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`flex items-start gap-4 p-4 rounded-2xl ${
                      adminMode
                        ? "cursor-pointer hover:ring-2 hover:ring-[#2457F5]"
                        : ""
                    } transition-all`}
                    style={{ background: "#E7E9E3" }}
                    onClick={() =>
                      adminMode && setPkgEdit({ cardId: selectedCard.id, pkg })
                    }
                  >
                    <div
                      className="w-5 h-5 rounded-full flex-none flex items-center justify-center mt-0.5"
                      style={{ background: "#2457F5" }}
                    >
                      <Check size={9} style={{ color: "#FFFFFF" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-tight">
                        {pkg.name}
                        {adminMode && (
                          <Edit3 size={9} className="inline ml-1 opacity-40" />
                        )}
                      </p>
                      <p className="text-xs opacity-55 mt-1 leading-relaxed">
                        {pkg.description}
                      </p>
                    </div>
                    <span className="text-base font-bold tabular-nums flex-none">
                      ${pkg.price}
                    </span>
                  </div>
                ))}
              </div>

              {/* Schedule CTA */}
              <div
                className="px-6 pb-6 pt-4"
                style={{ borderTop: "1px solid #E8F0F1" }}
              >
                <button
                  onClick={() => {
                    setAppointmentService(selectedCard.packages[0]?.name ?? "")
                    setSelectedCard(null)
                    setShowAppointmentForm(true)
                  }}
                  className="w-full py-4 rounded-2xl font-semibold text-base flex items-center justify-center gap-2.5 transition-all hover:opacity-90 active:scale-[0.98] min-h-[56px]"
                  style={{ background: "#2457F5", color: "#FFFFFF" }}
                >
                  <Calendar size={18} />
                  Agendar cita ahora
                </button>
                <p className="text-center text-xs opacity-40 mt-3">
                  O llama al{" "}
                  <a
                    href={`tel:${data.phone.replace(/\s/g, "")}`}
                    className="underline underline-offset-2"
                  >
                    {data.phone}
                  </a>
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAppointmentForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{
              background: "rgba(47,62,60,0.45)",
              backdropFilter: "blur(6px)",
            }}
            onClick={() => setShowAppointmentForm(false)}
          >
            <AppointmentRequestForm
              services={data.cards.flatMap((card) =>
                card.packages.map((pkg) => pkg.name),
              )}
              defaultService={appointmentService}
              onClose={() => setShowAppointmentForm(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Edit Package Modal ───────────────────────────────────────── */}
      <AnimatePresence>
        {pkgEdit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6"
            style={{ background: "rgba(47,62,60,0.55)" }}
            onClick={() => setPkgEdit(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", damping: 22, stiffness: 340 }}
              className="w-full max-w-sm rounded-3xl p-6"
              style={{ background: "#FBF9F1" }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-semibold mb-5">Editar paquete</h3>
              <PkgForm
                pkg={pkgEdit.pkg}
                onSave={(updated) => {
                  updatePkg(pkgEdit.cardId, updated)
                  setSelectedCard((prev) =>
                    prev
                      ? {
                          ...prev,
                          packages: prev.packages.map((p) =>
                            p.id === updated.id ? updated : p,
                          ),
                        }
                      : prev,
                  )
                  setPkgEdit(null)
                }}
                onCancel={() => setPkgEdit(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Edit Text Modal ──────────────────────────────────────────── */}
      <AnimatePresence>
        {textEdit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6"
            style={{ background: "rgba(47,62,60,0.55)" }}
            onClick={() => setTextEdit(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", damping: 22, stiffness: 340 }}
              className="w-full max-w-sm rounded-3xl p-6"
              style={{ background: "#FBF9F1" }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-semibold mb-4">{textEdit.label}</h3>
              <TextForm
                value={textEdit.value}
                onSave={(v) => {
                  textEdit.save(v)
                  setTextEdit(null)
                }}
                onCancel={() => setTextEdit(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Edit Hours Modal ─────────────────────────────────────────── */}
      <AnimatePresence>
        {hoursEdit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6"
            style={{ background: "rgba(47,62,60,0.55)" }}
            onClick={() => setHoursEdit(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", damping: 22, stiffness: 340 }}
              className="w-full max-w-sm rounded-3xl p-6"
              style={{ background: "#FBF9F1" }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-semibold mb-5">Editar horario</h3>
              <HoursForm
                row={hoursEdit}
                onSave={(updated) => {
                  setData((d) => ({
                    ...d,
                    hours: d.hours.map((r, i) =>
                      i === hoursIdx ? updated : r,
                    ),
                  }))
                  setHoursEdit(null)
                }}
                onCancel={() => setHoursEdit(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Admin login ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {showPin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6"
            style={{ background: "rgba(47,62,60,0.55)" }}
            onClick={() => setShowPin(false)}
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", damping: 22, stiffness: 340 }}
              className="w-full max-w-xs rounded-3xl p-6 text-center"
              style={{ background: "#FBF9F1" }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault()
                void submitPin()
              }}
            >
              <div
                className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                style={{ background: "#E7E9E3" }}
              >
                <Lock size={22} style={{ color: "#2F3E3C" }} />
              </div>
              <h3 className="font-semibold text-base">Modo Administrador</h3>
              <p className="text-xs opacity-45 mt-1 mb-5">
                Inicia sesión con tu cuenta de Axial Dental
              </p>
              <input
                autoFocus
                required
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="correo@axialdental.mx"
                className="w-full rounded-2xl border-2 border-[#E8F0F1] px-4 py-3.5 text-sm outline-none transition-colors focus:border-[#2457F5]"
                style={{
                  background: "#E7E9E3",
                  color: "#2F3E3C",
                }}
              />
              <input
                required
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Contraseña"
                className="mt-3 w-full rounded-2xl border-2 border-[#E8F0F1] px-4 py-3.5 text-sm outline-none transition-colors focus:border-[#2457F5]"
                style={{
                  background: "#E7E9E3",
                  color: "#2F3E3C",
                }}
              />
              {loginError && (
                <p className="mt-3 text-xs text-red-500">{loginError}</p>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full mt-4 py-3.5 rounded-2xl font-semibold text-sm min-h-[48px]"
                style={{ background: "#2457F5", color: "#FFFFFF" }}
              >
                {loggingIn ? "Ingresando..." : "Acceder"}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Admin FAB ────────────────────────────────────────────────── */}
      <motion.button
        onClick={handleAdminToggle}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full shadow-lg flex items-center justify-center min-h-[56px]"
        style={{
          background: "#2457F5",
          color: "#FFFFFF",
        }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        title={adminMode ? "Salir del modo admin" : "Acceder como admin"}
      >
        {adminMode ? <Unlock size={20} /> : <Lock size={20} />}
      </motion.button>
    </div>
  )
}

// ─── Sub-forms ────────────────────────────────────────────────────────────────

function TextForm({
  value,
  onSave,
  onCancel,
}: {
  value: string
  onSave: (v: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(value)
  return (
    <>
      <textarea
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="w-full rounded-2xl p-4 text-sm resize-none outline-none border-2 border-[#E8F0F1] focus:border-[#2457F5] transition-colors"
        style={{
          background: "#E7E9E3",
          color: "#2F3E3C",
          minHeight: 88,
        }}
      />
      <div className="flex gap-3 mt-4">
        <button
          onClick={onCancel}
          className="flex-1 py-3 rounded-2xl text-sm font-medium min-h-[48px]"
          style={{ background: "#E7E9E3" }}
        >
          Cancelar
        </button>
        <button
          onClick={() => onSave(draft)}
          className="flex-1 py-3 rounded-2xl text-sm font-semibold min-h-[48px]"
          style={{ background: "#2457F5", color: "#FFFFFF" }}
        >
          Guardar
        </button>
      </div>
    </>
  )
}

function HoursForm({
  row,
  onSave,
  onCancel,
}: {
  row: HourRow
  onSave: (r: HourRow) => void
  onCancel: () => void
}) {
  const [day, setDay] = useState(row.day)
  const [hours, setHours] = useState(row.hours)
  const [open, setOpen] = useState(row.open)

  const inputCls =
    "w-full rounded-2xl px-4 py-3 text-sm outline-none border-2 border-[#E8F0F1] focus:border-[#2457F5] transition-colors"
  const inputStyle = { background: "#E7E9E3", color: "#2F3E3C" }

  return (
    <>
      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium opacity-50 mb-1.5 block">
            Día(s)
          </label>
          <input
            className={inputCls}
            style={inputStyle}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs font-medium opacity-50 mb-1.5 block">
            Horario
          </label>
          <input
            className={inputCls}
            style={inputStyle}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className={`flex items-center gap-3 w-full px-4 py-3 rounded-2xl text-sm font-medium transition-all border-2 ${
            open ? "border-[#2457F5]" : "border-[#E8F0F1]"
          }`}
          style={{ background: "#E7E9E3", color: "#2F3E3C" }}
        >
          <div
            className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
              open ? "bg-[#2457F5]" : "bg-[#E8F0F1]"
            }`}
          >
            {open && <Check size={10} style={{ color: "#FFFFFF" }} />}
          </div>
          {open ? "Abierto ese día" : "Cerrado ese día"}
        </button>
      </div>
      <div className="flex gap-3 mt-5">
        <button
          onClick={onCancel}
          className="flex-1 py-3 rounded-2xl text-sm font-medium min-h-[48px]"
          style={{ background: "#E7E9E3" }}
        >
          Cancelar
        </button>
        <button
          onClick={() => onSave({ day, hours, open })}
          className="flex-1 py-3 rounded-2xl text-sm font-semibold min-h-[48px]"
          style={{ background: "#2457F5", color: "#FFFFFF" }}
        >
          Guardar
        </button>
      </div>
    </>
  )
}

function PkgForm({
  pkg,
  onSave,
  onCancel,
}: {
  pkg: Package
  onSave: (p: Package) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(pkg.name)
  const [desc, setDesc] = useState(pkg.description)
  const [price, setPrice] = useState(String(pkg.price))

  const inputCls =
    "w-full rounded-2xl px-4 py-3 text-sm outline-none border-2 border-[#E8F0F1] focus:border-[#2457F5] transition-colors"
  const inputStyle = { background: "#E7E9E3", color: "#2F3E3C" }

  return (
    <>
      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium opacity-50 mb-1.5 block">
            Nombre
          </label>
          <input
            className={inputCls}
            style={inputStyle}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs font-medium opacity-50 mb-1.5 block">
            Descripción
          </label>
          <textarea
            className={`${inputCls} resize-none`}
            style={{ ...inputStyle, minHeight: 72 }}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs font-medium opacity-50 mb-1.5 block">
            Precio (MXN)
          </label>
          <input
            type="text"
            className={inputCls}
            style={inputStyle}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
      </div>
      <div className="flex gap-3 mt-5">
        <button
          onClick={onCancel}
          className="flex-1 py-3 rounded-2xl text-sm font-medium min-h-[48px]"
          style={{ background: "#E7E9E3" }}
        >
          Cancelar
        </button>
        <button
          onClick={() =>
            onSave({
              ...pkg,
              name,
              description: desc,
              price: price.trim() || "0",
            })
          }
          className="flex-1 py-3 rounded-2xl text-sm font-semibold min-h-[48px]"
          style={{ background: "#2457F5", color: "#FFFFFF" }}
        >
          Guardar
        </button>
      </div>
    </>
  )
}

function AppointmentRequestForm({
  services,
  defaultService,
  onClose,
}: {
  services: string[]
  defaultService: string
  onClose: () => void
}) {
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const inputClassName =
    "w-full mt-2 rounded-2xl px-4 py-3.5 text-sm outline-none border-2 border-[#E8F0F1] focus:border-[#2457F5] transition-colors bg-[#F7F7F3] min-h-[48px]"

  return (
    <motion.form
      initial={{ y: 32, opacity: 0, scale: 0.98 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={{ type: "spring", damping: 24, stiffness: 320 }}
      onClick={(event) => event.stopPropagation()}
      onSubmit={async (event) => {
        event.preventDefault()
        setError("")
        setSubmitting(true)
        const form = new FormData(event.currentTarget)
        try {
          await requestAppointment({
            name: String(form.get("name") || ""),
            phone: String(form.get("phone") || ""),
            email: String(form.get("email") || ""),
            date: String(form.get("date") || ""),
            time: String(form.get("time") || ""),
            service: String(form.get("service") || ""),
            comments: String(form.get("comments") || ""),
          })
          setSubmitted(true)
        } catch (cause) {
          setError(
            cause instanceof Error
              ? cause.message
              : "No fue posible solicitar la cita",
          )
        } finally {
          setSubmitting(false)
        }
      }}
      className="w-full max-w-xl rounded-3xl p-6 md:p-8"
      style={{ background: "#FBF9F1", color: "#2F3E3C" }}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#2457F5] text-white">
            <Calendar size={21} />
          </div>
          <h2 className="font-serif text-2xl">Agenda tu cita</h2>
          <p className="mt-1 text-sm opacity-55">
            Déjanos tus datos y confirmaremos la disponibilidad.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-11 items-center justify-center rounded-full hover:bg-[#E7E9E3]"
          aria-label="Cerrar"
        >
          <X size={18} />
        </button>
      </div>
      {submitted ? (
        <div className="mt-8 rounded-2xl bg-[#E8F4EC] p-6 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-[#31724A] text-white">
            <Check size={21} />
          </div>
          <h3 className="mt-4 font-semibold">Solicitud recibida</h3>
          <p className="mt-2 text-sm opacity-60">
            Te contactaremos por WhatsApp para confirmar el horario.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 min-h-[48px] rounded-2xl bg-[#2457F5] px-6 font-semibold text-white"
          >
            Cerrar
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-xs font-semibold">
              Nombre completo
              <input
                required
                name="name"
                className={inputClassName}
                placeholder="Tu nombre"
              />
            </label>
            <label className="text-xs font-semibold">
              WhatsApp
              <input
                required
                name="phone"
                type="tel"
                className={inputClassName}
                placeholder="55 0000 0000"
              />
            </label>
            <label className="text-xs font-semibold md:col-span-2">
              Correo electrónico
              <input
                required
                name="email"
                type="email"
                className={inputClassName}
                placeholder="correo@ejemplo.com"
              />
            </label>
            <label className="text-xs font-semibold">
              Fecha preferida
              <input
                required
                name="date"
                type="date"
                className={inputClassName}
              />
            </label>
            <label className="text-xs font-semibold">
              Horario
              <select name="time" className={inputClassName} defaultValue="">
                <option value="" disabled>
                  Selecciona una hora
                </option>
                <option>09:00</option>
                <option>11:00</option>
                <option>13:00</option>
                <option>16:00</option>
                <option>18:00</option>
              </select>
            </label>
            <label className="text-xs font-semibold md:col-span-2">
              Tratamiento
              <select
                name="service"
                className={inputClassName}
                defaultValue={defaultService}
              >
                {services.map((service) => (
                  <option key={service}>{service}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold md:col-span-2">
              Comentarios{" "}
              <span className="font-normal opacity-45">(opcional)</span>
              <textarea
                name="comments"
                className={`${inputClassName} min-h-20 resize-none`}
                placeholder="Cuéntanos brevemente cómo podemos ayudarte..."
              />
            </label>
          </div>
          {error && (
            <p className="mt-4 text-center text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2457F5] font-semibold text-white hover:bg-[#1745D7] disabled:opacity-60"
          >
            <Check size={18} />
            {submitting ? "Enviando..." : "Solicitar cita"}
          </button>
          <p className="mt-3 text-center text-[11px] opacity-45">
            La cita se confirma por WhatsApp.
          </p>
        </>
      )}
    </motion.form>
  )
}
