import {after} from 'next/server'
import {checkToken} from '@/lib/auth-token'
import {getOrigin,reviewPath} from '@/lib/public-url'
import {announceReviewCreated} from '@/lib/review-events'
import {findTyped,publishTyped} from '@/lib/typed-store'
import {validatePath,validateTyped,TypedError} from '@/lib/typed-review'

type Context = {params:Promise<{type:string;key:string}>}
function failure(e:unknown) {
  return Response.json({error:e instanceof TypedError ? e.message : 'Review storage unavailable'}, {status:e instanceof TypedError ? e.status : 503})
}
export async function PUT(req:Request,ctx:Context) {
  const denied=checkToken(req); if(denied) return Response.json({error:denied},{status:401})
  try {
    const {type,key}=await ctx.params
    const p=validateTyped(type,key,await req.json().catch(()=>{throw new TypedError('body')}))
    const {review,outcome,info}=await publishTyped(p)
    if(outcome==='created') after(async()=>{await announceReviewCreated(review,{by:p.by.name,kind:p.by.kind})})
    const path=reviewPath(review.id)
    return Response.json({id:review.id,outcome,version:review.latest_version,type,subject:info.subject,subject_revision:info.subject_revision,visibility:info.visibility,url:getOrigin(req)+path,review_url:path},{status:outcome==='created'?201:200})
  } catch(e){return failure(e)}
}
export async function GET(req:Request,ctx:Context) {
  const denied=checkToken(req); if(denied) return Response.json({error:denied},{status:401})
  try {
    const {type,key}=await ctx.params; validatePath(type,key)
    const row=await findTyped(type,key)
    return row? Response.json({...row,url:getOrigin(req)+reviewPath(row.id)},{headers:{'Cache-Control':'no-store'}}):Response.json({error:'Not found'},{status:404})
  } catch(e){return failure(e)}
}
