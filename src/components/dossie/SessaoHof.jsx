import React,{useState,useEffect} from 'react'
import {base44} from '@/api/base44Client'
import {usePermissions} from '@/lib/PermissionsContext'
const views=['Frente','Diagonal direita','Perfil direito','Posterior direito','Nuca','Posterior esquerdo','Perfil esquerdo','Diagonal esquerda','Frente final','Queixo','Frente vertical','Testa','Topo','Nuca vertical']
const angles=['0°','45°','90°','135°','180°','225°','270°','315°','360°','Início vertical','Frente','Acima','Topo','Fim vertical']
function Photo({uri,alt}){
const [url,set]=useState('')
useEffect(()=>{let on=true;set('');if(uri)base44.integrations.Core.CreateFileSignedUrl({file_uri:uri,expires_in:600}).then(r=>{if(on)set(r.signed_url)}).catch(()=>{});return()=>{on=false}},[uri])
return url?<img className="w-full rounded-xl" src={url} alt={alt}/>:<small>{uri?'Imagem protegida':'Sem foto nesta posição'}</small>
}
export default function Sessao({patient}){
 const {perfil}=usePermissions(),enabled=['super_admin','profissional','profissional_clinico_premium'].includes(perfil)
 const [list,L]=useState([]),[pts,P]=useState([]),[images,I]=useState({}),[idx,N]=useState(0),[pos,V]=useState(null),[msg,M]=useState(''),[busy,B]=useState(false),[left,A]=useState(1),[right,D]=useState(0),[guide,G]=useState(false)
 const refresh=async()=>{const res=await base44.entities.HofSessao.filter({patient_id:patient.id},'-created_date',100);L(res)}
 useEffect(()=>{if(enabled)refresh().catch(()=>M('Histórico indisponível'))},[enabled,patient.id])
 const live=React.useRef(images);live.current=images;useEffect(()=>()=>Object.values(live.current).forEach(x=>URL.revokeObjectURL(x.url)),[patient.id])
 if(!enabled)return <p>Acesso reservado à equipe clínica.</p>
 async function save(){
 if(!pts.length&&!Object.keys(images).length)return M('Inclua uma foto ou aplicação.')
 if(Object.keys(images).length&&(!patient.consent_images||!guide))return M('Confira a autorização de imagem e registre o consentimento no cadastro.')
 B(true)
 try{
 const photos=[]
 for(const [i,x] of Object.entries(images)){
 const r=await base44.integrations.Core.UploadPrivateFile({file:x.file})
 if(!r.file_uri)throw Error()
 photos.push({index:Number(i),uri:r.file_uri})}
 const row=await base44.entities.HofSessao.create({patient_id:patient.id,points:pts,photos,autorizacao:guide})
 L([row,...list]);P([]);Object.values(images).forEach(x=>URL.revokeObjectURL(x.url));I({});N(0);V(null);G(false);M('Sessão registrada no dossiê.')
 }catch{M('Falha ao registrar a sessão. Verifique as permissões antes de tentar novamente.')}finally{B(false)}
 }
 function map(points,edit){return <div style={{position:'relative',maxWidth:210,margin:'8px auto'}}>
 <svg viewBox="0 0 200 245" style={{width:'100%',display:'block',cursor:edit?'crosshair':'default'}} onClick={e=>{if(!edit)return;const b=e.currentTarget.getBoundingClientRect();V({x:200*(e.clientX-b.left)/b.width,y:245*(e.clientY-b.top)/b.height})}}>
 <path d="M100 5C12 5 11 83 29 160Q37 206 84 235Q100 242 116 235Q163 206 171 160C189 83 188 5 100 5Z" fill="#98A9C42a" stroke="currentColor"/>
 <path d="M38 82Q54 70 85 83M115 83Q146 70 162 82M40 100Q62 83 83 100Q63 115 40 100M117 100Q138 83 160 100Q137 115 117 100M100 110L87 149Q100 157 113 149M67 181Q100 171 133 181Q100 202 67 181M100 16V228" fill="none" stroke="currentColor" opacity=".6"/>
 {points.map((q,i)=><g key={i}><circle cx={q.x} cy={q.y} r="8" fill="#303D59" stroke="#DCE3EF"/><text x={q.x} y={q.y+3} fill="#DCE3EF" fontSize="10" textAnchor="middle">{i+1}</text></g>)}{edit&&pos&&<circle {...{cx:pos.x,cy:pos.y}} r="7" fill="#98A9C4"/>}</svg></div>}
 return <section className="svPlate svTools"><h2>Registro de aplicações</h2><p>Toque no mapa para marcar a região tratada.</p>{map(pts,true)}
 {pos&&<form onSubmit={e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));P([...pts,{...pos,...d}]);V(null)}}>
 <input name="region" required placeholder="Região"/><input name="product" required placeholder="Produto"/><input name="batch" required placeholder="Lote"/><input name="amount" required type="number" min="0.001" step="0.001" placeholder="Quantidade"/><select name="unit"><option>U</option><option>mL</option></select><button>Adicionar ponto</button></form>}
 {pts.map((q,i)=><p key={i}>{i+1}. {q.region} · {q.product} · {q.amount} {q.unit}<button onClick={()=>P(pts.filter((_,k)=>k!==i))}>Remover</button></p>)}
 <h2>Captura guiada • {idx+1}/{views.length}</h2><p>{views[idx]} · {angles[idx]} · {Object.keys(images).length} fotos</p>
 <select aria-label="Ângulo" value={idx} onChange={e=>N(+e.target.value)}>{views.map((v,i)=><option value={i} key={i}>{v}</option>)}</select>
 <label><input type="checkbox" checked={guide} onChange={e=>G(e.target.checked)}/> Autorização para imagens conferida</label>
 {!patient.consent_images&&<p>Registre a autorização de imagem no cadastro para liberar a câmera.</p>}
 <input type="file" accept="image/*" capture="environment" disabled={!guide||!patient.consent_images||busy} onChange={e=>{const file=e.target.files[0];e.target.value='';if(!file)return;if(file.size>15000000||!file.type.startsWith('image/'))return M('Selecione uma imagem de até 15 MB.');if(images[idx])URL.revokeObjectURL(images[idx].url);I({...images,[idx]:{file,url:URL.createObjectURL(file)}})}}/>
 {images[idx]&&<img src={images[idx].url} alt={views[idx]} style={{maxHeight:240}}/>}
 <button onClick={()=>N((idx+1)%views.length)}>Próximo ângulo</button><button disabled={busy} onClick={save}>{busy?'Salvando…':'Salvar sessão'}</button><p role="status">{msg}</p>
 {list.length>0&&<><h2>Comparar sessões • {views[idx]}</h2><div className="grid gap-3 sm:grid-cols-2">{[right,left].map((k,j)=>{const r=list[k];return <div key={j}><select aria-label={'Sessão '+(j+1)} value={r?k:''} onChange={e=>(j?A:D)(Number(e.target.value))}><option disabled value="">Selecionar sessão</option>{list.map((u,i)=><option key={u.id} value={i}>{new Date(u.created_date).toLocaleString('pt-BR')}</option>)}</select>{r&&<><Photo uri={r.photos?.find(x=>x.index===idx)?.uri} alt={views[idx]}/>{map(r.points||[],false)}{r.points?.map((q,i)=><p key={i}>{i+1}. {q.region} · {q.product} · {q.amount} {q.unit} · lote {q.batch}</p>)}</>}</div>})}</div></>}
 </section>
}