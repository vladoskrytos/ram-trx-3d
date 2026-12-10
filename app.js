const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
const chapters=$$('section'),articles=$$('article')
function menu(on){
 root.classList.toggle('open',on);$('aside').hidden=!on;$('.menu').setAttribute('aria-expanded',on)
}
$('.menu').onclick=()=>menu($('aside').hidden)
for(const link of $$('aside a,.brand'))link.onclick=()=>menu(false)
function modal(id){
 menu(false);$('dialog[open]')?.close();$('#'+id).showModal()
}
for(const b of $$('[data-modal]'))b.onclick=()=>modal(b.dataset.modal)
for(const el of $$('dialog'))el.onclick=e=>{if(e.target===el&&!el.contains(document.elementFromPoint(e.clientX,e.clientY)?.parentElement)){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()}}
function full(on){
 root.classList.toggle('expanded',on)
 const btn=$('#expand')
 btn.title=on?'Вернуться к обзору':'На весь экран'
 btn.setAttribute('aria-label',btn.title)
 btn.querySelector('path').setAttribute('d',on?'M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5':'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')
 $('#focusTools').hidden=!on
 window.dispatchEvent(new Event('viewmode'))
}
$('#expand').onclick=()=>full(!root.classList.contains('expanded'))
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog[open]')){menu(false);full(false)}})
const dots=chapters.map((s,i)=>{
 const a=document.createElement('a');a.href='#'+s.id;a.title=$$('aside a')[i].textContent;a.setAttribute('aria-label',a.title);$('nav').append(a);return a
})
let current=-1,model
function update(t){
 const k=Math.round(t)
 if(current!==k){
 current=k;$('.scrollText').textContent=k===3?'Листайте вверх':'Листайте вниз'
 dots.forEach((a,i)=>{a.classList.toggle('current',k===i);a.setAttribute('aria-current',k===i?'step':'false');articles[i].classList.toggle('active',k===i);articles[i].setAttribute('aria-hidden',k!==i)})
 }
 model?.scroll(reduce?k:t)
}
gsap.registerPlugin(ScrollTrigger)
const motion={t:0}
gsap.to(motion,{t:3,ease:'none',onUpdate:()=>update(motion.t),scrollTrigger:{trigger:'#track',start:'top top',end:'bottom bottom',scrub:reduce?true:.38,invalidateOnRefresh:true}})
update(0)
import('./studio.js').then(m=>m.start(reduce)).then(m=>{model=m;update(motion.t)}).catch(e=>{
 console.error(e);$('#load').innerHTML='Не удалось запустить 3D. <a style="text-decoration:underline" href="https://sketchfab.com/3d-models/henneseydodge-ramtrx-a9dc0cfeab4b4a6598a6bcd99347cca6">Открыть модель на Sketchfab</a>'
})
if(location.hash==='#specs')history.replaceState(null,'',location.pathname+'#overview')
