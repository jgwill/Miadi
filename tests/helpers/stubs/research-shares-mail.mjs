// Stands in for @/lib/mail in the shelf share route tests: every message is kept in
// globalThis.__sharesTest.mails and nothing leaves the process (jgwill/Miadi#1005).
export async function sendMail(message) {
  globalThis.__sharesTest.mails.push(message)
  return { sent: true, to: message.to, id: `test-${globalThis.__sharesTest.mails.length}` }
}
export function publicUrl(_request, path) {
  return `https://miadi.test${path}`
}
