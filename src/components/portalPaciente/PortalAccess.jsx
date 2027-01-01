import React,{useState,useEffect} from "react";
import {Link} from "react-router-dom";
import {base44} from "@/api/base44Client";
import {clearPrivateSession} from "@/lib/sessionPrivacy";
import {portalApi} from "./portalConfig";
import {Loader2,Lock,UserPlus} from "lucide-react";
export default function PortalAccess({onAuthenticated,initialToken=""}) {
 const [token,setToken]=useState(()=>initialToken||sessionStorage.getItem("healthivo_invite")||""),[user,setUser]=useState(null),[checking,setChecking]=useState(true),[loading,setLoading]=useState(false),[error,setError]=useState("");
 useEffect(()=>{base44.auth.me().then(async u=>{setUser(u);if(!token){try{const res=await portalApi("retomar",{});if(res.access_token)onAuthenticated(res.access_token,res)}catch{}}}).catch(()=>{}).finally(()=>setChecking(false))},[]);
 useEffect(()=>{if(initialToken)setToken(initialToken)},[initialToken]);
 function code(v){try{const u=new URL(v);return u.searchParams.get("t")||u.searchParams.get("token")||v}catch{return v.trim()}}
 async function handle(e){e.preventDefault();setError("");if(!user){sessionStorage.setItem("healthivo_invite",code(token));window.location.href="/login?returnTo=%2Fportal-paciente";return;}
  setLoading(true);try{const res=await portalApi("resgatar",{token:code(token)});if(!res.access_token)throw Error("Não foi possível resgatar o convite.");sessionStorage.removeItem("healthivo_invite");onAuthenticated(res.access_token,res)}catch(e){setError(e.message)}finally{setLoading(false)}
 }
 return <div className="min-h-screen flex items-center justify-center p-5 bg-[#111522] text-[#DCE3EF]"><div className="max-w-md w-full rounded-[28px] border border-[#536684] bg-[#1E263B] p-6 shadow-xl grid gap-4">
 <img className="w-48 mx-auto" src="https://media.base44.com/images/public/699dbefdfbf6a591f90b6e3b/1126383ba408fc4db4bd4001e05a1d03_IMG_2027.png" alt="HEALTHIVO"/>
 <div><h1 className="text-2xl font-semibold">Área do paciente</h1><p className="text-sm text-[#98A9C4] mt-2">Seu acesso é gratuito e fica vinculado à conta com o e-mail cadastrado na clínica.</p></div>
 {checking?<p>Verificando acesso…</p>:<form className="grid gap-3" onSubmit={handle}><label className="grid gap-2 text-sm">Código recebido da clínica<input required value={token} onChange={e=>setToken(e.target.value)} placeholder="Cole o código ou link" autoComplete="off" className="bg-[#111522] border border-[#536684] rounded-xl p-3"/></label>
 {error&&<p className="text-rose-300 text-sm" role="alert">{error}</p>}
 {user&&<p className="text-sm text-[#98A9C4]">Conta: {user.email}</p>}
 <button type="submit" disabled={loading} className="rounded-xl p-3 bg-[#B8FF36] text-[#111522] font-semibold flex justify-center gap-2">{loading?<Loader2 className="animate-spin" size={18}/>:<Lock size={18}/>} {user?"Resgatar convite":"Já tenho conta · Entrar"}</button>
 {!user&&<Link to="/register?returnTo=%2Fportal-paciente" onClick={()=>sessionStorage.setItem("healthivo_invite",code(token))} className="rounded-xl p-3 text-center border border-[#536684]"><UserPlus className="inline mr-2" size={18}/>Criar conta gratuita</Link>}
 {user&&<button type="button" onClick={()=>{clearPrivateSession();base44.auth.logout("/portal-paciente")}} className="underline text-sm">Trocar de conta</button>}
 </form>}
 <Link to="/primeira-consulta" className="rounded-xl text-center border border-[#536684] p-3">Ainda não sou paciente · Solicitar consulta</Link><Link to="/login" className="text-sm text-center underline text-[#98A9C4]">Área da clínica</Link>
 </div></div>
}
