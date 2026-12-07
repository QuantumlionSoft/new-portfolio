const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const clean=require('sanitize-html');
const {rateLimit,normalizeMessage,insertContactMessage,supabaseHealth}=require('./lib/api.cjs');
const root=path.join(__dirname,'dist'), store=path.join(__dirname,'data','portfolio.json');
const ids=['hakkimda','deneyim','projeler','beceriler','egitim','iletisim'];
const types={'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf'};
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const siteUrl=(()=>{if(!process.env.SITE_URL)return '';const u=new URL(process.env.SITE_URL);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('SITE_URL herkese açık HTTPS ana adresi olmalıdır.');return u.origin+'/';})();
const digest=v=>createHash('sha256').update(v).digest();
const options={allowedTags:[...clean.defaults.allowedTags,'img','form','input','textarea','button','select','option','label','small','progress'],allowedAttributes:{'*':['class','id','aria-hidden','aria-label','title','data-cat','data-filter','data-width','data-level','role'],a:['href','target','rel','download'],img:['src','alt','loading'],input:['name','type','required','placeholder'],textarea:['name','rows','required','placeholder'],select:['name'],option:['value'],button:['type'],progress:['value','max']},allowedSchemes:['https','mailto','tel'],allowProtocolRelative:false,transformTags:{a:(tag,attribs)=>({tagName:tag,attribs:{...attribs,rel:'noopener noreferrer'}})}};
async function read(){try{return JSON.parse(await fs.readFile(store,'utf8'));}catch(e){if(e.code==='ENOENT') return {};throw e;}}
async function persist(value){const temp=`${store}.${randomBytes(8).toString('hex')}.tmp`;try{await fs.writeFile(temp,JSON.stringify(value,null,2)+'\n',{mode:0o600});await fs.rename(temp,store);}finally{await fs.rm(temp,{force:true});}}
function body(req){return new Promise((resolve,reject)=>{const chunks=[];let size=0;req.on('data',chunk=>{size+=chunk.length;if(size<=8_000_000)chunks.push(chunk);});req.on('end',()=>{try{if(size>8_000_000)throw Error();resolve(JSON.parse(Buffer.concat(chunks)));}catch{reject(Error('Geçersiz istek veya dosya çok büyük.'));}});req.on('error',reject);});}
async function main(){
  await fs.mkdir(path.dirname(store),{recursive:true});
  if(!(await fs.stat(store).catch(()=>null)))await persist(JSON.parse(await fs.readFile(path.join(__dirname,'data','defaults.json'),'utf8')));
  const keyFile=path.join(path.dirname(store),'.admin-key');
  const generated=randomBytes(24).toString('hex');
  if(!process.env.PORTFOLIO_ADMIN_KEY)await fs.writeFile(keyFile,generated+'\n',{flag:'wx',mode:0o600}).catch(e=>{if(e.code!=='EEXIST')throw e;});
  const key=process.env.PORTFOLIO_ADMIN_KEY||(await fs.readFile(keyFile,'utf8')).trim();
  if(key.length<32) throw Error('Yönetici anahtarı en az 32 karakter olmalıdır.');
  let queue=Promise.resolve();
  http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/api/template'&&req.method==='GET'){
        if(!timingSafeEqual(digest(req.headers.authorization||''),digest(`Bearer ${key}`)))return send(401,{error:'Yönetici anahtarı geçersiz.'});
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow'});
        return res.end(await fs.readFile(path.join(root,'index.html')));
      }
      if(url.pathname==='/api/content'){
        if(req.method==='GET'){const data=await read(),cv=data.cv||{};return send(200,{sections:data.sections,cv:cv.mode==='file'?'/cv.pdf':cv.url||'',cvMode:cv.mode||'default',cvName:cv.name||''});}
        if(!['POST','PUT'].includes(req.method))return send(405,{});
        if(!timingSafeEqual(digest(req.headers.authorization||''),digest(`Bearer ${key}`)))return send(401,{error:'Yönetici anahtarı geçersiz.'});
        if(req.method==='POST')return send(200,{authenticated:true});
        let d;try{d=await body(req);}catch(e){return send(400,{error:e.message});}
        if(!d || !ids.every(id=>typeof d.sections?.[id]==='string') || JSON.stringify(d.sections).length>180000)return send(400,{error:'İçerik eksik veya fazla büyük.'});
        const sections=Object.fromEntries(ids.map(id=>[id,clean(d.sections[id],options)]));
        let cv;
        if(d.cvMode==='file'&&d.cvFile){
          const encoded=d.cvFile.data;
          if(typeof encoded!=='string'||encoded.length>7_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return send(400,{error:'Geçersiz PDF.'});
          const pdf=Buffer.from(encoded,'base64');
          if(pdf.length>5*1024*1024||!pdf.subarray(0,5).equals(Buffer.from('%PDF-'))) return send(400,{error:'En fazla 5 MB boyutunda bir PDF yükleyin.'});
          cv={mode:'file',name:String(d.cvFile.name||'CV.pdf').slice(0,150),data:pdf.toString('base64')};
        }else if(d.cvMode==='link'){
          try{const u=new URL(d.cv);if(u.protocol!=='https:'||u.username||u.password||u.href.length>2048)throw Error();cv={mode:'link',url:u.href};}catch{return send(400,{error:'Geçerli bir HTTPS bağlantısı gir.'});}
        }else if(d.cvMode==='default')cv={mode:'default'};
        else if(d.cvMode!=='file')return send(400,{error:'Geçersiz CV seçeneği.'});
        const task=queue.then(async()=>{const selected=cv||(await read()).cv;if(selected?.mode!=='file'&&!cv)return false;await persist({sections,cv:selected});return true;});
        queue=task.catch(()=>{});
        if(!(await task))return send(400,{error:'Önce PDF dosyası seç.'});
        return send(200,{saved:true});
      }
      if(url.pathname==='/api/health'&&req.method==='GET'){
        const sb=await supabaseHealth();
        return send(sb.ok?200:503,{ok:sb.ok,supabase:sb.status,time:new Date().toISOString()});
      }
      if(url.pathname==='/api/contact'&&req.method==='POST'){
        const limit=rateLimit(req,'contact',5,10*60*1000);
        if(!limit.ok){
          res.setHeader('Retry-After',String(limit.retryAfter));
          return send(429,{error:'Çok fazla mesaj gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.'});
        }
        let payload;try{payload=await body(req);}catch(e){return send(400,{error:e.message});}
        const checked=normalizeMessage(payload);
        if(checked.error)return send(400,{error:checked.error});
        try{await insertContactMessage(checked.value);}
        catch(e){console.error('İletişim kaydı başarısız:',e.message);return send(502,{error:'Mesaj şu anda kaydedilemedi. Lütfen tekrar deneyin.'});}
        return send(200,{saved:true});
      }
      if(!['GET','HEAD'].includes(req.method))return send(405,{});
      if(url.pathname==='/sitemap.xml'){
        if(!siteUrl)return send(404,{});
        res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});
        return res.end(req.method==='HEAD'?undefined:`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escapeHtml(siteUrl)}</loc></url></urlset>`);
      }
      if(url.pathname==='/robots.txt'&&siteUrl){
        res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
        return res.end(req.method==='HEAD'?undefined:`User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
      }
      if(url.pathname==='/index.html'&&siteUrl){res.writeHead(308,{Location:'/'});return res.end();}
      if(url.pathname==='/cv.pdf'){
        const {cv}=await read();if(cv?.mode!=='file')return send(404,{});
        const pdf=Buffer.from(cv.data,'base64');res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'inline; filename="CV.pdf"','Content-Length':pdf.length});return res.end(req.method==='HEAD'?undefined:pdf);
      }
      let file=url.pathname==='/'?'/index.html':['/admin','/admin/'].includes(url.pathname)?'/admin/index.html':url.pathname;
      file=decodeURIComponent(file);const location=path.resolve(root,'.'+file);const type=types[path.extname(location)];
      if(!type||!location.startsWith(root+path.sep))return send(404,{});
      const bytes=await fs.readFile(location).catch(()=>null);if(!bytes)return send(404,{});
      if(file.startsWith('/admin/'))res.setHeader('X-Robots-Tag','noindex, nofollow');
      let content=bytes;
      if(file==='/index.html'){
        const data=await read();
        content=bytes.toString('utf8').replace(/(<section id="(hakkimda|deneyim|projeler|beceriler|egitim|iletisim)"[^>]*>)[\s\S]*?(<\/section>)/g,(match,open,id,close)=>typeof data.sections?.[id]==='string'?open+data.sections[id]+close:match);
        const cv=data.cv?.mode==='file'?'/cv.pdf':data.cv?.url;
        if(cv)content=content.replaceAll('href="assets/Kaan_Ergun_CV.pdf"',()=>`href="${escapeHtml(cv)}"`);
        if(siteUrl){
          const canonical=escapeHtml(siteUrl), image=canonical+'assets/og-cover.jpg';
          content=content.replace('</head>',`  <link rel="canonical" href="${canonical}" />\n  <meta property="og:url" content="${canonical}" />\n  <meta property="og:image" content="${image}" />\n  <meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />\n  <meta property="og:image:alt" content="Kaan Ergün — Full Stack Yazılım Geliştirici" />\n  <meta name="twitter:image" content="${image}" />\n</head>`).replace('name="twitter:card" content="summary"','name="twitter:card" content="summary_large_image"');
        }
      }
      res.writeHead(200,{'Content-Type':type});res.end(req.method==='HEAD'?undefined:content);
    }catch(e){console.error(e.message);if(!res.headersSent)send(500,{error:'Yerel depolamaya erişilemedi.'});else res.end();}
  }).listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1',()=>console.log(`Portfolyo hazır. Yönetici anahtarı: ${process.env.PORTFOLIO_ADMIN_KEY?'ortam değişkeninde':'data/.admin-key dosyasında'}.`));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
