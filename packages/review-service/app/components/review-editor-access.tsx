"use client"
import { useActionState } from "react"
import { addEditor, revokeEditor } from "@/app/review/manage/workflow-actions"
import type { EditorRow } from "@/lib/review-editors"
export function ReviewEditorAccess({ id, editors }: { id: string; editors: EditorRow[] }) {
  const [state, action, pending] = useActionState(addEditor, { key: "", name: "", error: "" })
  return <details className="rounded-lg border border-border p-3">
    <summary className="min-h-11 cursor-pointer py-2 font-medium">Review editors</summary>
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1">Name<input name="name" required maxLength={40} className="min-h-11 rounded-md border bg-background px-3 text-base" /></label>
      {(["edit", "kind", "workflow", "diver"] as const).map((ability) => <label key={ability} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="abilities" value={ability} defaultChecked={ability === "edit"} /><span>{ability}{["workflow", "diver"].includes(ability) && <small className="block text-muted-foreground">Starts work by an agent in the factory</small>}</span></label>)}
      <button disabled={pending} className="min-h-11 rounded-md border px-3">Add editor</button>
    </form>
    {state.error && <p role="alert">{state.error}</p>}
    {state.key && <div className="my-3 break-all rounded-md border p-3"><p>Give this key to {state.name}. It is shown once.</p><code className="select-all">{state.key}</code><p className="mt-2">Sign in at <a className="underline" href={`/review/${id}/editor`}>the review editor page</a>.</p></div>}
    <ul className="mt-4 flex flex-col gap-3">{editors.map((editor) => <li key={editor.id} className="border-t pt-3"><strong>{editor.name}</strong><p className="text-sm text-muted-foreground">{editor.abilities.join(", ")} · added by {editor.added_by} · {new Date(editor.added_at).toISOString().slice(0, 10)}</p>{editor.revoked_at ? <p>Revoked</p> : <form action={revokeEditor}><input type="hidden" name="id" value={id} /><input type="hidden" name="editorId" value={editor.id} /><button className="min-h-11 px-3 text-destructive">Revoke</button></form>}</li>)}</ul>
  </details>
}
