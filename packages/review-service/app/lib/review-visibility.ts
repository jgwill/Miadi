import {cookies} from 'next/headers'
import {PORTAL_SESSION_COOKIE,isValidPortalSession} from './portal-auth'
import {typedInfo} from './typed-review'

export async function mayReadReview(data:unknown) {
  return typedInfo(data)?.visibility !== 'private' || isValidPortalSession((await cookies()).get(PORTAL_SESSION_COOKIE)?.value)
}
