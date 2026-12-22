// Run against localhost:3000 built with NEXT_PUBLIC_SUPABASE_URL=https://demo.invalid and NEXT_PUBLIC_SUPABASE_ANON_KEY=preview.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});try{
 const p=await b.newPage({serviceWorkers:'block'})
 p.setDefaultTimeout(5000);p.on('pageerror',console.error)
 const url='http://localhost:3000/'
 const user={id:'demo',email:'test@example.invalid',factors:[]}
 let sent=false,updated=false
 await p.route('https://demo.invalid/**',async r=>{
 const q=r.request(),path=new URL(q.url()).pathname
 const body=q.postDataJSON()||{}
 let json={}
 if(path.endsWith('/recover'))sent=!!body.code_challenge
 if(path.endsWith('/token')){assert(body.code_verifier);json={access_token:'test',refresh_token:'dummy',expires_in:3600,token_type:'bearer',user}}
 if(path.endsWith('/user')){updated=q.method()==='PUT';json=user}
 await r.fulfill({json})
 })
 await p.goto(url)
 await p.getByText('Am uitat parola').click()
 await p.locator('[name=email]').fill(user.email)
 await p.getByText('Trimite linkul').click()
 await p.getByText(/Dacă adresa/).waitFor()
 assert(sent)
 await p.goto(url+'?code=test')
 await p.locator('[name=confirm]').waitFor()
 for(const n of ['password','confirm'])await p.locator('[name='+n+']').fill('Example-test-only')
 await p.getByText('Schimbă parola').click()
 await p.getByText(/Parola a fost schimbată/).waitFor()
 assert(updated)
 console.log('Recovery mock OK')
}finally{await b.close()}})()
