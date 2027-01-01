import {demo} from '@/lib/svDemo'
import {clearPrivateSession} from '@/lib/sessionPrivacy'
import {ClipboardList} from 'lucide-react'
import {Navigate,useNavigate} from 'react-router-dom'
import {flushSync} from "react-dom"
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { usePermissions } from "@/lib/PermissionsContext";
import BuscaPacientes from "@/components/layout/BuscaPacientes";
import { Image } from "@/components/ui/image";

const navigation = [
  // Clínico
  { name: "Dashboard",           href: "Dashboard",          group: "clinico" },
  { name: "Pacientes",           href: "Patients",            group: "clinico" },
  { name: "Anamnese de Pacientes", href: "AnamnesePacientes", group: "clinico" },
  { name: "Dossiê da Paciente",  href: "DossiePatient",      group: "clinico" },
  { name: "Agenda",              href: "Agenda",             group: "clinico" },
  { name: "Prontuários",         href: "MedicalRecords",     group: "clinico" },
  { name: "Análise Facial",      href: "FacialAnalysis",     group: "clinico" },
  { name: "Antes e Depois",      href: "BeforeAfterIA",      group: "clinico" },
  { name: "Protocolos",          href: "Protocols",          group: "clinico" },
  { name: "Protocolos e Procedimentos",  href: "ProtocolosPremium",  group: "clinico" },
  { name: "Planos de Assinatura",href: "PlanosAssinatura",   group: "clinico" },
  { name: "Financeiro",          href: "Financial",          group: "clinico" },
  { name: "DRE da Clínica",      href: "DREClinica",         group: "clinico" },
  { name: "Gestão Financeira",   href: "GestaoFinanceira",   group: "clinico" },
  { name: "Analytics Agenda",   href: "AnalyticsAgenda",    group: "comercial" },
  { name: "Search Console",     href: "SearchConsoleAgenda", group: "comercial" },
  { name: "Estoque",             href: "Inventory",          group: "clinico" },
  // Comercial
  { name: "CRM",                 href: "CRM",                group: "comercial" },
  { name: "Bate-papo",           href: "Chat",               group: "comercial" },
  { name: "Triagem IA",          href: "Intake",             group: "comercial" },
  { name: "Simulações Full Face", href:"FullFaceSimulations", group:"clinico" },
  { name: "Preços", href:"Pricing", group:"comercial" },
  { name: "Pedidos de privacidade", href:"CentralPrivacidade", group:"admin" },
  // Administrativo
  { name: "GitHub Monitor",      href: "GitHubMonitor",      group: "admin" },
  { name: "Mesclar Pacientes",   href: "MesclarPacientes",   group: "admin" },
  { name: "Auditoria Duplicid.", href: "AuditoriaDuplicidades", group: "admin" },
  { name: "Governança Doc.",     href: "Governanca",         group: "admin" },
  { name: "Vigilância Sanitária",href: "VigilanciaPage",     group: "admin" },
  { name: "Config. da Clínica",  href: "ClinicSettingsPage", group: "admin" },
  { name: "Configurações",       href: "Settings",           group: "admin" },
  { name: "Usuários",            href: "UsuariosPermissoes",  group: "admin" },
  { name: "Portal da Paciente",  href: "PortalAdmin",        group: "admin" },
  { name: "Assinaturas CRM",     href: "AssinaturasCRM",     group: "admin" },
];

import {House,CalendarDays,Users,Wallet,ChartNoAxesCombined,Menu,X,LogOut,Search} from 'lucide-react'
import {useTheme} from '@/lib/theme'
import './sanvirel.css'
import './healthivo-material.css'
import './healthivo-design-system.css'
function lens(ctx,v){
let c=ctx,x=27+64*v,pi=Math.PI,stretch=Math.sin(pi*v)*5
c.save()
function rect(a,b,w,h,r,f,s){c.beginPath();c.roundRect(a,b,w,h,r);c.fillStyle=f;c.fill();if(s){c.lineWidth=.8;c.strokeStyle=s;c.stroke()}}
function dot(a,b,r,f){c.beginPath();c.arc(a,b,r,0,2*pi);c.fillStyle=f;c.fill()}
c.shadowColor='#11152255';c.shadowBlur=9;c.shadowOffsetY=4
rect(7,18,104,38,20,'rgba(30,38,59,'+(.23+.21*v)+')','#DCE3EF85')
c.shadowBlur=c.shadowOffsetY=0;c.globalAlpha=Math.max(0,1-4*Math.min(v,1-v));c.fillStyle='#DCE3EF';c.font='15px Inter, sans-serif';c.textAlign='center';c.fillText(v<.5?'Claro':'Escuro',v<.5?82:35,42);c.globalAlpha=1
let a=c.createLinearGradient(x-27,3,x+20,69)
;['#DCE3EF85','#DCE3EF18','#5366842a','#DCE3EF45'].forEach((q,i)=>a.addColorStop(i/3,q))
c.shadowColor='#11152280';c.shadowBlur=12;c.shadowOffsetY=5
rect(x-25-stretch,12+stretch*.4,50+stretch*2,50-stretch*.8,25,a,'#E7F5FFc8');c.shadowBlur=c.shadowOffsetY=0
let sheen=c.createRadialGradient(x-13,14,0,x-11,17,48);sheen.addColorStop(0,'#DCE3EF69');sheen.addColorStop(.45,'#DCE3EF06');sheen.addColorStop(.84,'#DCE3EF01');sheen.addColorStop(1,'#DCE3EF39');rect(x-23-stretch,14+stretch*.4,46+stretch*2,46-stretch*.8,22,sheen,'#DCE3EF40');rect(x-13,14+stretch*.4,26,1.6,1,'#F2FAFFcf');rect(x-10,59-stretch*.4,20,1.2,1,'#98C8FA9c')
// Corona solar em tons quentes; o vidro externo mantém a paleta azul-prata.
let k=Math.max(0,1-Math.abs(v-.5)*5)
const corona=c.createRadialGradient(x,37,7.2,x,37,25)
corona.addColorStop(0,'rgba(255,226,155,'+(.43+.22*k)+')')
corona.addColorStop(.16,'rgba(255,193,78,'+(.25+.17*k)+')')
corona.addColorStop(.44,'rgba(244,155,47,'+(.11+.08*k)+')')
corona.addColorStop(1,'rgba(255,171,57,0)')
dot(x,37,25,corona)
const solar=c.createRadialGradient(x-2.8,34.4,.3,x,37,8.6)
solar.addColorStop(0,'#FFF9DB')
solar.addColorStop(.32,'#FFF0B1')
solar.addColorStop(.72,'#FFD56D')
solar.addColorStop(1,'#FFAE46')
c.shadowColor='#FFD16Caa';c.shadowBlur=10+12*k;dot(x,37,8.4,solar)
c.shadowBlur=0
if(v<.32){
  c.globalAlpha=1-v/.32
  for(let i=0;i<8;i++){c.save();c.translate(x,37);c.rotate(i*pi/4);rect(-.75,-13,1.5,3.1,1,'#FFDC84');c.restore()}
  c.globalAlpha=1
}
if(v>0){
  c.beginPath();c.arc(x,37,8.2,0,pi*2);c.clip()
  const off=Math.max(0,1-v/.41)*14-Math.max(0,(v-.63)/.37)*3.8
  const moonX=x+off,moonY=37-Math.abs(off)
  const umbra=c.createRadialGradient(moonX-1.1,moonY-1.8,0,moonX,moonY,7.8)
  umbra.addColorStop(0,'#0B101A');umbra.addColorStop(.77,k?'#111522':'#182034');umbra.addColorStop(1,'#293247')
  dot(moonX,moonY,7.65,umbra)
}
c.restore()
}


function Eclipse(){
const {theme,setTheme}=useTheme(),ref=React.useRef(),v=React.useRef(theme==='light'?0:1),drag=React.useRef(null),skip=React.useRef(false),frame=React.useRef()
function draw(x){v.current=x;const c=ref.current.getContext('2d');c.setTransform(3,0,0,3,0,0);c.clearRect(0,0,118,74);lens(c,x)}
function move(to){cancelAnimationFrame(frame.current);const from=v.current,t=performance.now();function tick(now){const z=window.matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-t)/520));draw(from+(to-from)*(.5-.5*Math.cos(z*Math.PI)));if(z<1)frame.current=requestAnimationFrame(tick)}frame.current=requestAnimationFrame(tick)}
useEffect(()=>{move(theme==='light'?0:1);return ()=>cancelAnimationFrame(frame.current)},[theme])
return <button className="svSwitch" aria-label="Alternar tema" onPointerDown={e=>{drag.current=[e.clientX,v.current];skip.current=false;e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(!drag.current)return;let dx=e.clientX-drag.current[0];if(Math.abs(dx)>4){skip.current=true;cancelAnimationFrame(frame.current);draw(Math.max(0,Math.min(1,drag.current[1]+dx/52)))}}} onPointerCancel={()=>{drag.current=null;move(theme==='light'?0:1)}} onPointerUp={()=>{if(skip.current){const t=Math.round(v.current);setTheme(t?'dark':'light');move(t)}drag.current=null}} onClick={e=>{if(!skip.current||!e.detail)setTheme(theme==='light'?'dark':'light');skip.current=false}}><canvas width="354" height="222" ref={ref}/></button>
}
const shortcuts=[['Dashboard','Início',House],['Agenda','Agenda',CalendarDays],['Patients','Pacientes',Users],['Financial','Financeiro',Wallet],['AnamnesePacientes','Anamnese',ClipboardList]]
export default function Layout({children,currentPageName}){
const navigate=useNavigate()
const [term,filter]=useState('')
const clean=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const {hasMenu,loading,perfil}=usePermissions(),[open,set]=useState(false),[search,find]=useState(false),dialog=React.useRef(),vt=React.useRef(null),reflectionFrame=React.useRef(null),reflectionPoint=React.useRef(null),pageRef=React.useRef(null),routeTimer=React.useRef(null)
const links=shortcuts.filter(([k])=>hasMenu(k)),index=links.findIndex(([k])=>k===currentPageName)
useEffect(() => {
  const element = dialog.current;
  // Durante a checagem de permissões o <dialog> ainda não existe.
  // Não chamar close() em ref nula nem fechar um diálogo que já está fechado.
  if (!element) return;
  if (open) {
    delete element.dataset.closing;
    if (!element.open) element.showModal();
    return;
  }
  if (element.open) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      delete element.dataset.closing;
      element.close();
      return;
    }
    element.dataset.closing = "true";
    const timer = window.setTimeout(() => {
      if (element.open) element.close();
      delete element.dataset.closing;
    }, 280);
    return () => window.clearTimeout(timer);
  }
}, [open, loading, perfil, currentPageName])
useEffect(()=>{set(false);find(false);filter("")},[currentPageName])
useEffect(()=>()=>{if(reflectionFrame.current!==null)cancelAnimationFrame(reflectionFrame.current);if(routeTimer.current!==null)clearTimeout(routeTimer.current)},[])
function reflect(e){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches || (e.pointerType==='touch' && e.type==='pointermove'))return
  const target=e.target
  if(!(target instanceof Element))return
  const control=target.closest('button:not(:disabled):not(.svSwitch),.svDock a,.svRibbon a,.healthivo-lime-button,.healthivo-neutral-button,[role="tab"],.healthivo-glass-thumb')
  const surface=target.closest('.healthivo-surface,.healthivo-glass-modal,.healthivo-glass-sheet,.healthivo-catalog-card,.healthivo-glass-card,.svPlate,.svDock,.svRibbon,.bg-card,[data-sv],.rounded-xl.border,.rounded-2xl.border')
  reflectionPoint.current={targets:[...new Set([control,surface].filter(Boolean))],x:e.clientX,y:e.clientY}
  if(reflectionFrame.current!==null)return
  reflectionFrame.current=requestAnimationFrame(()=>{
    reflectionFrame.current=null
    const point=reflectionPoint.current
    if(!point)return
    for(const el of point.targets){
      if(!el.isConnected)continue
      const b=el.getBoundingClientRect()
      if(!b.width||!b.height)continue
      const x=Math.max(0,Math.min(100,(point.x-b.left)/b.width*100))
      const y=Math.max(0,Math.min(100,(point.y-b.top)/b.height*100))
      el.style.setProperty('--mx',x.toFixed(1)+'%')
      el.style.setProperty('--my',y.toFixed(1)+'%')
    }
  })
}
if(loading)return <p role="status">Carregando…</p>
if(perfil==='visualizacao')return <div className="svPlate svTools"><h2>Acesso da equipe</h2>Peça à administração que confira seu vínculo e perfil. <a href="/privacidade">Privacidade e conta</a><button onClick={()=>{clearPrivateSession();base44.auth.logout()}}>Sair</button></div>
if(!hasMenu(currentPageName))return <Navigate replace to={createPageUrl(navigation.find(n=>hasMenu(n.href))?.href||'login')}/>
function transition(e){
 const a=e.target instanceof Element?e.target.closest('a[href^="/"]'):null
 if(!a||e.defaultPrevented||a.target||a.hasAttribute('download')||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
 const destino=a.getAttribute('href')
 if(!destino||destino.startsWith('//'))return
 if(dialog.current?.open)set(false)
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
 // Deixar navegação para a própria Link quando a rota não muda (ex.: âncora).
 if(destino===location.pathname+location.search+location.hash)return
 e.preventDefault()
 if(routeTimer.current!==null){clearTimeout(routeTimer.current);routeTimer.current=null}
 // O menu se recolhe usando sua própria animação de saída, sem congelar o top-layer.
 if(dialog.current?.open||!document.startViewTransition){
   if(pageRef.current)pageRef.current.dataset.leaving="true"
   routeTimer.current=setTimeout(()=>{
     routeTimer.current=null
     if(pageRef.current)delete pageRef.current.dataset.leaving
     navigate(destino)
   },dialog.current?.open?280:145)
   return
 }
 if(vt.current){vt.current.skipTransition?.();vt.current=null}
 try{
   const t=document.startViewTransition(()=>flushSync(()=>navigate(destino)))
   vt.current=t
   t.finished.catch(()=>{}).finally(()=>{if(vt.current===t)vt.current=null})
 }catch{navigate(destino)}
}
return <div onClickCapture={transition} className="svShell" onPointerDown={reflect} onPointerMove={reflect}>
<header className="svTop"><button aria-label="Abrir menu" onClick={()=>set(true)}><Menu size={19}/><span className="svMenuLabel">Menu</span></button><div className="svBrand"><Image src="https://media.base44.com/images/public/699dbefdfbf6a591f90b6e3b/1126383ba408fc4db4bd4001e05a1d03_IMG_2027.png" alt="HEALTHIVO" fittingType="fit" className="svLogo"/></div>
<nav className="svDock" style={{'--n':links.length||1,'--i':Math.max(index,0)}}>{index>=0&&<i/>}{links.map(([k,name,Icon])=><Link key={k} to={createPageUrl(k)} aria-current={k===currentPageName?'page':undefined}><Icon size={19}/>{name}</Link>)}</nav>
{hasMenu("Patients")&&<button aria-label="Buscar paciente" type="button" title="Buscar paciente" aria-expanded={search} className="svSearch" onClick={()=>find(v=>!v)}><Search className="svSearchIcon" size={24} strokeWidth={2.6} aria-hidden="true" focusable="false"/></button>}<Eclipse/></header>
{demo&&<p className="svDemo">Demonstração · Use apenas dados fictícios. Recarregar limpa as alterações.</p>}
<nav aria-label="Acesso clínico" className="svRibbon">{navigation.filter(n=>['AnamnesePacientes','DossiePatient','MedicalRecords','FacialAnalysis','BeforeAfterIA','Protocols','ProtocolosPremium','Inventory','DREClinica','AnalyticsAgenda'].includes(n.href)&&hasMenu(n.href)).map(n=><Link key={n.href} aria-current={n.href===currentPageName?'page':undefined} to={createPageUrl(n.href)}>{n.name.replace(' de Pacientes','').replace(' da Paciente','')}</Link>)}</nav>
{search&&<div className="svPlate svLookup"><BuscaPacientes variant="mobile"/></div>}
<dialog ref={dialog} className="svDrawer" aria-label="Menu de navegação" onCancel={e=>{e.preventDefault();set(false)}} onClose={()=>set(false)} onClick={e=>{if(e.target===dialog.current)set(false)}}><div><button onClick={()=>set(false)} aria-label="Fechar menu"><X/></button><b>Menu</b><input type="search" className="svFind" placeholder="Buscar no menu" aria-label="Buscar no menu" value={term} onChange={e=>filter(e.target.value)}/>
{['clinico','comercial','admin'].map((g,i)=><section key={g}><h3>{['Clínica','Comercial','Administração'][i]}</h3>{navigation.filter(n=>n.group===g&&hasMenu(n.href)&&clean(n.name).includes(clean(term))).map(n=><Link key={n.href} aria-current={n.href===currentPageName?'page':undefined} onClick={()=>set(false)} to={createPageUrl(n.href)}>{n.name}</Link>)}</section>)}
<Link to="/termos">Termos de uso</Link><Link to="/privacidade">Privacidade e conta</Link><button onClick={()=>{clearPrivateSession();base44.auth.logout()}}><LogOut size={18}/> Sair</button></div></dialog>
<main ref={pageRef} key={currentPageName} className="svPage" data-module={currentPageName}>{children}</main></div>
}