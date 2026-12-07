import type React from "react"
import { statusStyles, type PatientStatus } from "./model"

export const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border border-[#DCE5EA] bg-white px-4 text-[14px] text-[#183247] outline-none transition placeholder:text-[#9AAAB5] focus:border-[#2457F5] focus:ring-4 focus:ring-[#EAF0FF]"

export function Field({
  label,
  optional,
  children,
}: {
  label: string
  optional?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="block text-[13px] font-semibold text-[#385064]">
      <span>{label}</span>
      {optional && (
        <span className="ml-1 font-normal text-[#91A0AB]">(opcional)</span>
      )}
      {children}
    </label>
  )
}

export function StatusBadge({ status }: { status: PatientStatus }) {
  return (
    <span
      className={`inline-flex min-h-8 items-center rounded-full px-3 text-[12px] font-semibold ${statusStyles[status]}`}
    >
      <span className="mr-2 size-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}
