import { AccessDoor } from "@/components/community/access-door"

export const dynamic = "force-dynamic"

/** GPT setup for people who hold a token (jgwill/Miadi#712). */
export default function GptSpecsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="signed-in" what="The GPT specifications are for the people who hold a token.">
      {children}
    </AccessDoor>
  )
}
