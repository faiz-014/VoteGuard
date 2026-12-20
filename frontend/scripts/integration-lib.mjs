import { createHmac } from 'node:crypto'

export const PROXY_API='http://127.0.0.1:5173/api'
export const DIRECT_API='http://127.0.0.1:8080/api'
export const stepAt=(now=Date.now())=>Math.floor(now/30_000)

export function decodeBase32(value){
  if(typeof value!=='string'||!(/^[A-Z2-7]+={0,6}$/i.test(value)))throw new Error('Invalid test authenticator secret format.')
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits=0, buffer=0
  const bytes=[]
  for(const char of value.toUpperCase().replace(/=+$/,'')){
    buffer=(buffer<<5)|alphabet.indexOf(char);bits+=5
    if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255)}
  }
  return Buffer.from(bytes)
}
export function totpCode(secret,step){
  if(!Number.isSafeInteger(step)||step<0)throw new Error('Invalid TOTP step.')
  const counter=Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const hash=createHmac('sha1',decodeBase32(secret)).update(counter).digest()
  const offset=hash[hash.length-1]&15
  return String((hash.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0')
}
export function validateLocalTestPath(path){
  return typeof path==='string'&&/^\/(?:health|auth|admin|voter|candidates)(?:\/[A-Za-z0-9_-]+)*(?:\?[^#\s]*)?$/.test(path)
}
class CheckFailure extends Error {
  constructor(message){super(message);this.name='CheckFailure'}
}
export function check(condition,message){if(!condition)throw new CheckFailure(message)}
export function sameId(a,b){return a!=null&&b!=null&&String(a)===String(b)}
export function isSuccessReceipt(receipt,id){
  return receipt?.voted===true&&sameId(receipt.electionId,id)&&
    Number.isFinite(Date.parse(receipt.votedAt))&&
    !Object.hasOwn(receipt,'candidateId')&&!Object.hasOwn(receipt,'ballotId')
}
export async function request(method,path,{body,form,token,expected=200,errorCode,base=PROXY_API,binary=false,fetchImpl=fetch}={}){
  check([PROXY_API,DIRECT_API].includes(base)&&validateLocalTestPath(path),'Refusing non-local test API URL.')
  check(!(body!==undefined&&form!==undefined),'Test request cannot send JSON and multipart together.')
  let response
  try{
    const headers={Accept:binary?'image/png':'application/json'}
    if(token)headers.Authorization='Bearer '+token
    if(body!==undefined)headers['Content-Type']='application/json'
    response=await fetchImpl(base+path,{method,headers,body:form??(body===undefined?undefined:JSON.stringify(body)),redirect:'error',signal:AbortSignal.timeout(15_000)})
  }catch{throw new CheckFailure(method+' '+path+' could not reach the local API. Check both running servers. Do not retry a mutation without checking server state.')}
  const prefix=method+' '+path
  if(binary&&response.status===expected&&expected<400){
    check(response.headers.get('content-type')?.startsWith('image/png'),prefix+' did not return a PNG.')
    return new Uint8Array(await response.arrayBuffer())
  }
  let json
  try{json=await response.json()}catch{throw new CheckFailure(prefix+' returned non-JSON response (HTTP '+response.status+'). Check local proxy/backend.')}
  const safeCode=typeof json?.errorCode==='string'&&/^[A-Z0-9_]{1,80}$/.test(json.errorCode)?' ('+json.errorCode+')':''
  check(response.status===expected,prefix+' expected HTTP '+expected+', received '+response.status+safeCode+'.')
  if(path==='/health')return json
  if(expected>=400){
    check(json?.success===false,prefix+' returned unexpected error envelope.')
    if(errorCode)check(json.errorCode===errorCode,prefix+' expected '+errorCode+', received '+(safeCode||'unknown')+'.')
    return {errorCode:json.errorCode}
  }
  check(json?.success===true,prefix+' returned unexpected success envelope.')
  return json.data
}
export function isCheckFailure(error){return error instanceof CheckFailure}
