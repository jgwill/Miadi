'use client'

import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'

export function InquiryDraft() {
  const [drafted, setDrafted] = useState(false)

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); setDrafted(true) }}>
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="inquiry">
        What should the Factory investigate next?
        <textarea id="inquiry" required rows={4} placeholder="A question, tension, or possible path…" className="resize-none rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-base text-white outline-none placeholder:text-white/35 focus:border-cyan-300" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="connection">
        Connect it to
        <select id="connection" className="rounded-xl border border-white/15 bg-[#10151d] px-4 py-3 text-white outline-none focus:border-cyan-300">
          <option>Plot threads</option><option>Marks</option><option>Jev evaluation</option><option>Research trace</option>
        </select>
      </label>
      <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-200 px-5 font-semibold text-slate-950 transition hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200">
        {drafted ? <><Check aria-hidden="true" /> Draft held locally</> : <>Hold this thought <ArrowRight aria-hidden="true" /></>}
      </button>
      <p className="text-xs text-white/45">Draft only. Nothing is posted or sent.</p>
    </form>
  )
}
