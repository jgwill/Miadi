"use client"
import { useActionState } from "react"
import { signInEditor } from "@/app/review/[id]/editor/actions"
export function ReviewEditorLogin({ id }: { id: string }) {
  const [state, action, pending] = useActionState(signInEditor, { error: "" })
  return <form action={action} className="mx-auto flex max-w-md flex-col gap-4 rounded-xl border border-border p-5">
    <h1 className="text-2xl font-semibold">Open review editor</h1>
    <input type="hidden" name="id" value={id} />
    <label className="flex flex-col gap-2">Editor key<input name="key" type="password" required autoComplete="off" className="min-h-11 rounded-md border border-border bg-background px-3 text-base" /></label>
    <button disabled={pending} className="min-h-11 rounded-md bg-primary px-4 text-primary-foreground">Open editor</button>
    {state.error && <p role="alert">{state.error}</p>}
  </form>
}
