import React from 'react'
import { Component } from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'

// Tema nativo noturno; preferência salva é aplicada antes da primeira pintura
try {
  const tema = localStorage.getItem('pb-theme') === 'light' ? 'light' : 'dark'
  document.documentElement.classList.add(tema)
  document.documentElement.style.colorScheme = tema
} catch {
  document.documentElement.classList.add('dark')
  document.documentElement.style.colorScheme = 'dark'
}

class StartupBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('HEALTHIVO startup error', error, info); }
  render() {
    if (this.state.error) return <div role="alert" style={{minHeight:'100dvh',background:'#111522',color:'#DCE3EF',padding:'max(36px,env(safe-area-inset-top)) 24px',fontFamily:'Inter,system-ui,sans-serif',display:'flex',alignItems:'center',justifyContent:'center'}}><div style={{maxWidth:420,width:'100%',padding:28,border:'1px solid #536684',borderRadius:24,background:'#1E263B'}}><h1 style={{fontSize:25,margin:'0 0 12px'}}>HEALTHIVO</h1><p>Não foi possível carregar esta tela. Seus dados estão preservados.</p><p style={{fontSize:12,opacity:.7}}>Código de diagnóstico: interface</p><p style={{fontSize:12,overflowWrap:"anywhere",whiteSpace:"pre-wrap",color:"#B8FF36"}}>{String(this.state.error?.message || this.state.error).slice(0,550)}</p><button onClick={()=>window.location.reload()} style={{background:'#DCE3EF',color:'#111522',border:0,borderRadius:18,padding:'13px 22px',fontWeight:600}}>Tentar novamente</button></div></div>;
    return this.props.children;
  }
}
ReactDOM.createRoot(document.getElementById('root')).render(<StartupBoundary><App /></StartupBoundary>);
