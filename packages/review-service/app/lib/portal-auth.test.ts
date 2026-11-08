import { afterEach, describe, expect, it } from "vitest"
import { isValidPortalAuthorization } from "./portal-auth"

const originalUser = process.env.PORTAL_USER
const originalPassword = process.env.PORTAL_PASSWORD

afterEach(() => {
  process.env.PORTAL_USER = originalUser
  process.env.PORTAL_PASSWORD = originalPassword
})

describe("portal Basic Auth", () => {
  it("accepts the configured credentials", () => {
    process.env.PORTAL_USER = "manager"
    process.env.PORTAL_PASSWORD = "correct:horse"
    const encoded = Buffer.from("manager:correct:horse").toString("base64")

    expect(isValidPortalAuthorization(`Basic ${encoded}`)).toBe(true)
  })

  it("rejects incorrect credentials", () => {
    process.env.PORTAL_USER = "manager"
    process.env.PORTAL_PASSWORD = "correct"
    const encoded = Buffer.from("manager:wrong").toString("base64")

    expect(isValidPortalAuthorization(`Basic ${encoded}`)).toBe(false)
  })

  it("fails closed when credentials are not configured", () => {
    delete process.env.PORTAL_USER
    delete process.env.PORTAL_PASSWORD

    expect(isValidPortalAuthorization("Basic dGVzdDp0ZXN0")).toBe(false)
  })
})
