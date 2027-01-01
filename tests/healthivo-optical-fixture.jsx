// Browser test fixture uses invented labels and numbers, never the clinic database.
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/sanvirel.css';
import '../src/healthivo-material.css';
import '../src/healthivo-design-system.css';
import { OpticalPilot, OpticalLayer } from '../src/components/healthivo/OpticalPilot';
function Fixture(){
  const [clicks,setClicks]=React.useState(0);
  const [mounted,setMounted]=React.useState(true);
  return <div className="svShell">
    <header style={{display:'flex',justifyContent:'space-between',marginBottom:24,alignItems:'center'}}>
      <strong>HEALTHIVO</strong><button id="theme" onClick={()=>document.documentElement.classList.toggle('light')}>Claro / Escuro</button>
    </header>
    <main className="svPage">
      {mounted ? <OpticalPilot>
        <h1>Visão geral</h1>
        <div style={{display:'flex',gap:12,marginBottom:18}}>
          <button className="hv-liquid-action hv-liquid-primary" id="tap" onClick={()=>setClicks(n=>n+1)} style={{flex:1,background:'#303D59',color:'white'}}>
            <OpticalLayer radius={15}/><span>Nova Consulta</span>
          </button>
          <button className="hv-liquid-action" id="unmount" onClick={()=>setMounted(false)} style={{flex:1,color:'inherit'}}>
            <OpticalLayer radius={15}/><span>Fechar teste</span>
          </button>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:16}}>
          {['Recebido Hoje','Lucro Hoje','Agenda Hoje','Pacientes Ativos'].map((label,i)=><div key={label} className="svPlate hv-liquid-card" style={{minHeight:104,boxSizing:'border-box'}}><OpticalLayer/><p>{label}</p><strong style={{fontSize:24}}>{i<2?'R$ 1.250,00':'12'}</strong><p style={{fontSize:13}}>Exemplo fictício</p></div>)}
        </div>
        <p id="counter">Ações: {clicks}</p>
        <div style={{height:1100}}/>
        <div id="last" className="svPlate hv-liquid-card"><OpticalLayer/><p>Cartão de teste no fim da página</p></div>
      </OpticalPilot>:<p id="closed">Teste encerrado</p>}
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<Fixture />);
