import React from 'react'
import {createRoot} from 'react-dom/client'
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '../src/components/ui/dialog'
import '../src/sanvirel.css'
import '../src/healthivo-material.css'
import '../src/healthivo-design-system.css'
function Test(){
 const [open,setOpen]=React.useState(true),[editor,setEditor]=React.useState(false)
 return <><button id="reopen" onClick={()=>setOpen(true)}>Abrir histórico</button><Dialog open={open} onOpenChange={setOpen}>
 <DialogContent className="svClinical healthivo-anamnese-dialog">
 <DialogHeader className="healthivo-anamnese-dialog-header">
 <DialogTitle className="healthivo-anamnese-dialog-title">Anamnese — Ana Exemplo Sobrenome de Teste Muito Longo</DialogTitle>
 <DialogDescription className="sr-only">Histórico de exemplo</DialogDescription>
 </DialogHeader>
 <div className="space-y-3 healthivo-anamnese-history">
 <details className="svTools svConsent"><summary>Autorizações do atendimento</summary><div><p>Este teste não registra nenhuma escolha real.</p><form><label><input type="checkbox"/>Autorizo fotografias (registro fictício).</label><label><input type="checkbox"/>Autorizo lembretes (registro fictício).</label><input placeholder="Nome de quem responde"/><button type="button">Registrar escolhas</button></form></div></details>
 <div className="healthivo-anamnese-history-heading flex items-center justify-between gap-2 flex-wrap"><p className="healthivo-anamnese-count">0 avaliação(ões) registrada(s) para Ana Exemplo</p><button type="button" className="healthivo-anamnese-new" onClick={()=>setEditor(true)}>+ Nova anamnese</button></div>
 <div className="healthivo-anamnese-empty">Nenhuma anamnese registrada</div>
 <Dialog open={editor} onOpenChange={setEditor}><DialogContent className="healthivo-anamnese-dialog healthivo-anamnese-editor-dialog"><DialogHeader className="healthivo-anamnese-dialog-header"><DialogTitle className="healthivo-anamnese-dialog-title">Nova anamnese</DialogTitle><DialogDescription className="sr-only">Editor de exemplo</DialogDescription></DialogHeader><div id="editor-form">Formulário fictício</div></DialogContent></Dialog>
 </div></DialogContent></Dialog></>
}
createRoot(document.getElementById('root')).render(<Test/>)
