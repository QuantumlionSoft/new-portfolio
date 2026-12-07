import {createApp,h,onMounted} from 'vue';
import {injectSpeedInsights} from '@vercel/speed-insights';
import {initPortfolio} from './app.js';
const main=document.querySelector('main.main');
const sections=[...main.querySelectorAll(':scope > section')].map(el=>({id:el.id,class:el.className,html:el.innerHTML}));
createApp({setup(){
  onMounted(()=>{
    initPortfolio();
    injectSpeedInsights();
  });
  return ()=>sections.map(s=>h('section',{key:s.id,id:s.id,class:s.class,innerHTML:s.html}));
}}).mount(main);
