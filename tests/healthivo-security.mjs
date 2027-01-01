import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {webcrypto} from 'node:crypto';
import {validWebhookToken,safeProviderId} from '../base44/shared/webhookSecurity.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token='ficticio-exclusivo-de-teste-0123456789';
assert.equal(await validWebhookToken(token,token),true);
for(const received of [null,'',token+'x','incorrect','x'.repeat(1025)])assert.equal(await validWebhookToken(token,received),false);
assert.equal(await validWebhookToken('',token),false);
for(const id of ['evt_123-4','pay_abc'])assert.equal(safeProviderId(id),true);
for(const id of [null,{},'../customers','foo?x=1','a/b','a'.repeat(161)])assert.equal(safeProviderId(id),false);
const read=p=>fs.readFileSync(p,'utf8');
const billing=read('base44/functions/healthivoBilling/entry.ts');
assert.ok(billing.indexOf('validWebhookToken(expected,req.headers.get')<billing.indexOf('const resultado = await processarWebhook'));
assert.ok(billing.includes('Webhook not configured')&&billing.includes('ASAAS_WEBHOOK_TOKEN'));
for(const name of ['receberPerfilSensorial','sensorflowConvite']){
 const code=read('base44/functions/'+name+'/entry.ts');
 assert.ok(code.includes('HEALTHIVO — Novo preenchimento SensorFlow'));
 assert.ok(!code.includes('payload_received')&&!code.includes('JSON.stringify(responseBody)')&&!code.includes('Gmail send error:'));
 assert.ok(!code.includes('linhas.map'));
}
assert.ok(read('src/lib/AuthContext.jsx').includes('clearPrivateSession();'));
assert.ok(read('src/lib/sessionPrivacy.js').includes('queryClientInstance.clear()'));
assert.ok(read('index.html').includes('name="referrer" content="no-referrer"'));
for(const name of ['healthivoBilling','receberPerfilSensorial','sensorflowConvite','getWebhookSecrets','gerarKitDocumental']){
 const path='base44/functions/'+name+'/entry.ts';
 const result=ts.transpileModule(read(path),{fileName:path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext}});
 assert.equal(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,path);
}
console.log('OK: validação de webhook, dados mínimos em notificações, limpeza de sessão e sintaxe de cinco funções alteradas (teste local, não integração).');
