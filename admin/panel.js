import {createApp, ref, shallowRef, computed} from 'vue/dist/vue.esm-bundler.js';

const titles={hakkimda:'Hakkımda',deneyim:'Deneyim',projeler:'Projeler',beceriler:'Beceriler',egitim:'Eğitim',iletisim:'İletişim',cv:'CV'};
const collections={deneyim:['.timeline','.tl-item'],projeler:['#projectGrid','.project'],beceriler:['.skills-grid','.skill-card'],egitim:['.edu-grid','.edu-card']};

function fields(root, skip){
  const walker=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  const result=[];
  for(let node; (node=walker.nextNode()); ){
    const n=node;
    if(skip?.contains(n)) continue;
    if(n.nodeType===3 && n.data.trim()){
      const tag=n.parentElement.tagName;
      if(['SCRIPT','STYLE'].includes(tag)) continue;
      const value=n.data.trim();
      result.push({label:/^H[1-6]$/.test(tag)?'Başlık':tag==='P'?'Açıklama':'Metin',value,long:value.length>90,update:v=>n.data=` ${v} `});
    }else if(n.nodeType===1){
      const attr=n.matches('a[href]:not([href^="#"]):not([href="assets/Kaan_Ergun_CV.pdf"])')?'href':n.matches('img[src]:not(.logo-img)')?'src':n.matches('[data-cat]')?'data-cat':null;
      if(attr) result.push(attribute(n,attr));
    }
  }
  return result;
}
const attribute=(n,attr)=>({label:attr==='href'?'Bağlantı':attr==='src'?'Görsel adresi':'Kategori (web, ai, ecom)',value:n.getAttribute(attr),update:v=>n.setAttribute(attr,v)});
const ContentFields={props:['fields'],template:`<label v-for="(field,i) in fields" :key="i"><span>{{ field.label }}</span><textarea v-if="field.long" rows="3" :value="field.value" @input="field.update($event.target.value)"></textarea><input v-else :value="field.value" @input="field.update($event.target.value)"></label>`};

createApp({
  components:{ContentFields},
  setup(){
    const source=shallowRef(null), active=ref('hakkimda'), cv=ref(''), cvMode=ref('default'), cvName=ref(''), cvFile=ref(null), password=ref(''), status=ref(''), working=ref(false), revision=ref(0), opened=ref(-1);
    const templates={}; let key='';
    const view=computed(()=>{
      const version=revision.value;
      const root=source.value?.getElementById(active.value), config=collections[active.value];
      const list=config&&root?.querySelector(config[0]);
      return {version,list,fields:root?fields(root,list):[],records:list?[...list.querySelectorAll(config[1])].map(item=>({item,fields:[...(item.hasAttribute('data-cat')?[attribute(item,'data-cat')]:[]),...fields(item)]})):[]};
    });
    async function login(){
      working.value=true;status.value='İçerik yükleniyor…';
      try{
        const candidate=password.value;
        const auth=await fetch('/api/content',{method:'POST',headers:{Authorization:`Bearer ${candidate}`}});
        if(!auth.ok)throw Error(auth.status===401?'Yönetici anahtarı geçersiz.':'İçerik servisi hazır değil. Yerel sunucunun çalıştığını kontrol et.');
        const [page,saved]=await Promise.all([fetch('/api/template',{headers:{Authorization:`Bearer ${candidate}`}}),fetch('/api/content')]);
        if(!page.ok||!saved.ok)throw Error('Portfolyo içeriği yüklenemedi.');
        const doc=new DOMParser().parseFromString(await page.text(),'text/html');
        for(const [id,[selector,item]] of Object.entries(collections))templates[id]=doc.getElementById(id).querySelector(`${selector} ${item}`)?.cloneNode(true);
        const data=await saved.json();
        for(const id of Object.keys(titles))if(typeof data.sections?.[id]==='string')doc.getElementById(id).innerHTML=data.sections[id];
        cvMode.value=data.cvMode||'default';cv.value=cvMode.value==='link'?data.cv:'';cvName.value=data.cvName||'';cvFile.value=null;key=candidate;password.value='';source.value=doc;
        status.value='Değişiklikler kaydedilene kadar portfolyoya yansımaz.';
      }catch(e){status.value=e.message;}finally{working.value=false;}
    }
    function add(){const item=templates[active.value]?.cloneNode(true);if(!item||!view.value.list)return;item.classList.remove('featured');opened.value=view.value.records.length;view.value.list.append(item);revision.value++;}
    const recordTitle=item=>(item.querySelector('.tl-org')||item.querySelector('h3,h4'))?.textContent.trim()||'Kayıt';
    function remove(item){if(confirm('Bu kayıt düzenleyiciden kaldırılsın mı?')){item.remove();revision.value++;}}
    async function pick(event){
      const file=event.target.files?.[0];cvFile.value=null;if(!file)return;
      if(!file.name.toLowerCase().endsWith('.pdf')||file.size>5*1024*1024){event.target.value='';status.value='En fazla 5 MB boyutunda bir PDF seç.';return;}
      working.value=true;
      try{const reader=new FileReader();const data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});cvFile.value={name:file.name,data};status.value='PDF seçildi. Kaydettiğinde geçerli olacak.';}catch{status.value='PDF okunamadı.';}finally{working.value=false;}
    }
    async function publish(){
      if(!confirm('Değişiklikler yerel JSON dosyasına kaydedilsin mi?'))return;
      working.value=true;status.value='Yayınlanıyor…';
      try{
        const sections=Object.fromEntries(Object.keys(titles).filter(id=>id!=='cv').map(id=>[id,source.value.getElementById(id).innerHTML]));
        const r=await fetch('/api/content',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({sections,cv:cv.value.trim(),cvMode:cvMode.value,cvFile:cvFile.value})});
        const data=await r.json();if(!r.ok)throw Error(data.error||'Yayınlanamadı.');if(cvMode.value==='file'&&cvFile.value)cvName.value=cvFile.value.name;status.value='Yerel JSON dosyasına kaydedildi. Portfolyoyu yenileyerek sonucu görebilirsin.';
      }catch(e){status.value=e.message;}finally{working.value=false;}
    }
    function lock(){if(!confirm('Panel kapatılsın mı? Yayınlanmayan değişiklikler kaybolur.'))return;key='';source.value=null;active.value='hakkimda';cv.value='';status.value='Panel kapatıldı.';}
    return {titles,source,active,cv,cvName,cvMode,cvFile,pick,password,status,working,view,opened,recordTitle,login,add,remove,publish,lock};
  },
  template:`<form v-if="!source" @submit.prevent="login"><label>Yönetici anahtarı<input type="password" v-model="password" autocomplete="off" required minlength="32"></label><button class="btn btn-primary" :disabled="working">Düzenleyiciyi aç</button><p>Anahtar sunucuda doğrulanır ve tarayıcıda kalıcı olarak saklanmaz.</p></form>
  <div v-else class="panel-workspace"><nav aria-label="İçerik bölümleri"><button v-for="(label,id) in titles" :key="id" type="button" :aria-pressed="active===id" @click="active=id; opened=-1">{{ label }}</button></nav>
  <div id="editor" :key="active+'-'+view.version"><h2>{{ titles[active] }}</h2><template v-if="active==='cv'"><label>CV kaynağı<select v-model="cvMode"><option value="default">Varsayılan PDF</option><option value="file">PDF yükle</option><option value="link">Bağlantı kullan</option></select></label><template v-if="cvMode==='file'"><label>PDF dosyası (en fazla 5 MB)<input type="file" accept=".pdf,application/pdf" @change="pick"></label><p v-if="cvFile || cvName">{{ cvFile?.name || cvName }}</p></template><label v-if="cvMode==='link'">CV bağlantısı (HTTPS)<input type="url" v-model="cv" placeholder="https://…"></label></template><template v-else><content-fields :fields="view.fields"></content-fields><details class="record" v-for="(record,i) in view.records" :key="i" :open="i===0 || i===opened"><summary><span class="record-number">{{ String(i+1).padStart(2, '0') }}</span>{{ recordTitle(record.item) }}</summary><div class="record-body"><content-fields :fields="record.fields"></content-fields><button type="button" @click="remove(record.item)">Bu kaydı kaldır</button></div></details><button v-if="view.list" class="btn btn-ghost" type="button" @click="add">+ Yeni kayıt ekle</button></template></div>
  <div class="actions"><button type="button" class="btn btn-primary" :disabled="working" @click="publish">Değişiklikleri kaydet</button><button type="button" class="btn btn-ghost" :disabled="working" @click="lock">Paneli kapat</button></div></div>
  <p id="status" role="status" aria-live="polite">{{ status }}</p>`
}).mount('#admin-app');
