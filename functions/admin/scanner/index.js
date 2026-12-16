// The static fallback denies the camera. Only the standalone scanner overrides it.
export async function onRequest({request,env}){
  const path=new URL(request.url).pathname;
  const response=await env.ASSETS.fetch(request);
  if(path!=='/admin/scanner/'||env.SFINGE_CARD!=='true'||!response.ok)return response;
  const headers=new Headers(response.headers);
  headers.set('Permissions-Policy','camera=(self), microphone=(), geolocation=()');
  headers.set('Cache-Control','no-store');
  headers.set('X-Frame-Options','DENY');
  headers.set('X-Robots-Tag','noindex, nofollow');
  return new Response(response.body,{status:response.status,headers});
}
