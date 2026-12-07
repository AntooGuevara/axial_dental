import {
  Activity,
  Bell,
  CalendarDays,
  CircleDollarSign,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Plus,
  Settings,
  Users,
} from "lucide-react"

export function Sidebar({
  active,
  onChange,
  onLogout,
}: {
  active: string
  onChange: (value: string) => void
  onLogout: () => void
}) {
  const items = [
    { id: "dashboard", label: "Inicio", icon: LayoutDashboard },
    { id: "agenda", label: "Agenda de citas", icon: CalendarDays },
    { id: "patients", label: "Pacientes y expedientes", icon: Users },
    { id: "services", label: "Servicios y precios", icon: CircleDollarSign },
    { id: "settings", label: "Configuración", icon: Settings },
  ]

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[252px] flex-col border-r border-[#E3EAEF] bg-white px-4 py-6">
      <button
        className="mb-9 flex min-h-12 items-center gap-3 px-3 text-left"
        onClick={() => onChange("dashboard")}
      >
        <span className="grid size-10 place-items-center rounded-xl bg-[#2457F5] text-white shadow-[0_8px_18px_rgba(36,87,245,.22)]">
          <Activity size={23} strokeWidth={2.2} />
        </span>
        <span>
          <strong className="block text-[18px] tracking-[-0.3px] text-[#16324F]">
            Axial Dental
          </strong>
          <span className="text-[10px] font-semibold uppercase tracking-[1.7px] text-[#8AA0AE]">
            Clínica integral
          </span>
        </span>
      </button>

      <p className="mb-2 px-4 text-[10px] font-bold uppercase tracking-[1.5px] text-[#A2AFB8]">
        Gestión clínica
      </p>
      <nav className="space-y-1.5">
        {items.slice(0, 4).map((item) => {
          const Icon = item.icon
          const isActive = active === item.id
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-[13px] font-semibold transition ${
                isActive
                  ? "bg-[#EAF0FF] text-[#2457F5]"
                  : "text-[#617481] hover:bg-[#F5F8FA] hover:text-[#28485D]"
              }`}
            >
              <Icon size={19} strokeWidth={isActive ? 2.3 : 1.8} />
              {item.label}
            </button>
          )
        })}
      </nav>

      <p className="mb-2 mt-8 px-4 text-[10px] font-bold uppercase tracking-[1.5px] text-[#A2AFB8]">
        Sistema
      </p>
      <nav>
        {items.slice(4).map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-[13px] font-semibold transition ${
                active === item.id
                  ? "bg-[#EAF0FF] text-[#2457F5]"
                  : "text-[#617481] hover:bg-[#F5F8FA]"
              }`}
            >
              <Icon size={19} strokeWidth={1.8} />
              {item.label}
            </button>
          )
        })}
      </nav>

      <button
        onClick={onLogout}
        className="mt-auto mb-3 flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-[13px] font-semibold text-[#617481] transition hover:bg-[#F5F8FA] hover:text-[#28485D]"
      >
        <LogOut size={19} />
        Volver al sitio
      </button>
      <div className="rounded-2xl border border-[#E0E9EE] bg-[#F7FAFB] p-3">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#183D57] text-xs font-bold text-white">
            DR
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-[#243E51]">
              Dr. Ricardo Álvarez
            </p>
            <p className="truncate text-[11px] text-[#8798A3]">
              Cirujano dentista
            </p>
          </div>
          <MoreHorizontal size={18} className="text-[#8FA0AB]" />
        </div>
      </div>
    </aside>
  )
}

export function Topbar({
  title,
  onNewPatient,
}: {
  title: string
  onNewPatient: () => void
}) {
  const currentDate = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date())

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#E6ECEF] bg-white/95 px-8 backdrop-blur">
      <div>
        <p className="text-[11px] font-medium text-[#8A9BA6]">
          {currentDate.charAt(0).toUpperCase() + currentDate.slice(1)}
        </p>
        <h1 className="text-[20px] font-bold tracking-[-0.4px] text-[#183247]">
          {title}
        </h1>
      </div>
      <div className="flex items-center gap-3">
        <button
          aria-label="Notificaciones"
          className="relative grid size-12 place-items-center rounded-xl border border-[#E0E8EC] bg-white text-[#597080] hover:bg-[#F4F8FA]"
        >
          <Bell size={19} />
          <span className="absolute right-3 top-3 size-2 rounded-full border-2 border-white bg-[#D26464]" />
        </button>
        <button
          onClick={onNewPatient}
          className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-5 text-[13px] font-bold text-white shadow-[0_8px_20px_rgba(36,87,245,.2)] transition hover:bg-[#1745D7]"
        >
          <Plus size={18} />
          Nuevo paciente
        </button>
      </div>
    </header>
  )
}
