import {ALL_CHARACTERS} from '/src/game/characters'
import {drawCharacter} from '/src/game/characterRenderer'
import {createInitialRig,updatePreviewRig} from '/src/game/rig'
import {setActiveCharacterVisualStyle} from '/src/game/realisticRenderer'
import {CHARACTER_CUTOUT_MAP} from '/src/game/characterAssets'
const ids=Object.keys(CHARACTER_CUTOUT_MAP)
const roster=ids.map(id=>ALL_CHARACTERS.find(c=>c.id===id))
const options=new URLSearchParams(location.search)
const grid=options.has('grid')
const select=document.querySelector('select')
for(const c of roster)select.add(new Option(c.name||c.id,c.id))
select.value=ids.includes(options.get('id'))?options.get('id'):'akira'
let pose='idle',facing=1,rig,timer
function reset(){
 rig=createInitialRig(0)
 if(pose==='spike_swing'){rig.animActionId='swing';rig.animFrameCursor=2}
 for(let i=0;i<24;i++)updatePreviewRig(rig,pose,1/60,1.2,pose==='run'?300:0,pose==='jump'?-220:0,0,'normal')
}
for(const [name,id] of Object.entries({'Đứng':'idle','Chạy':'run','Nhảy':'jump','Đập bóng':'spike_swing','⇄ Đổi hướng':'flip'})){
 const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',pose===id)
 b.onclick=()=>{if(id==='flip')facing*=-1;else{pose=id;document.querySelector('button.active').classList.remove('active');b.classList.add('active')}reset();paint()}
 document.querySelector('nav').append(b)
}
const main=document.querySelector('main')
function change(){
 const id=select.value
 if(grid){
    const link=document.querySelector('a')
  link.href='?id=akira'
  link.textContent='Xem từng nhân vật'
  main.className='grid'
  main.innerHTML=roster.map(c=>`<section><h2><a href="?id=${c.id}">${c.name||c.id}</a></h2><div><img src="${CHARACTER_CUTOUT_MAP[c.id]}"><canvas width="400" height="480"></canvas><canvas width="400" height="480"></canvas></div><aside>Ảnh gốc · Lineless · The Spike</aside></section>`).join('')
 }else{
  document.querySelector('img').src=CHARACTER_CUTOUT_MAP[id]
  history.replaceState(null,'','?id='+id)
 }
 document.querySelector('footer').textContent=grid?'Ảnh gốc  /  Lineless  /  The Spike':(ids.indexOf(id)+1)+' / '+ids.length
 reset()
 let tries=0
 clearInterval(timer)
 paint()
 timer=setInterval(()=>{paint();if(++tries>=12)clearInterval(timer)},300)
}
function paint(){
 const canvases=main.querySelectorAll('canvas')
 for(let i=0;i<2;i++){
  setActiveCharacterVisualStyle(i?'the_spike_puppet':'lineless_spike')
  for(let j=i;j<canvases.length;j+=2){
   const canvas=canvases[j],ctx=canvas.getContext('2d')
   const char=roster[grid?Math.floor(j/2):select.selectedIndex]
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save()
   const scale=canvas.width/800
   ctx.scale(scale,scale);ctx.translate(400,830);const zoom=pose==='jump'?4.45:4.85;ctx.scale(zoom,zoom)
   drawCharacter(ctx,rig,rig.blendPose,char,{detailLevel:'game',x:0,y:0,facing})
   ctx.restore()
  }
 }
}
select.onchange=change
change()


