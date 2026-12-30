import assert from "node:assert/strict";
import { createDemo } from "../src/lib/svDemo.js";
import { catalogExamples } from "../src/lib/healthivoCatalogExamples.js";

const demo = createDemo();
const [procedures,premium,models] = await Promise.all([
  demo.entities.Procedure.list(),
  demo.entities.ProtocoloPremium.list(),
  demo.entities.Protocol.list()
]);
assert.equal(procedures.length,17);
assert.equal(premium.length,7);
assert.equal(models.length,2);
assert.ok(procedures.every(p=>p.status==="active" && p.id.startsWith("demo-")));
assert.ok(premium.every(p=>p.status==="ativo" && p.id.startsWith("demo-")));
assert.ok(models.every(p=>p.status==="active" && p.id.startsWith("demo-")));
assert.equal(procedures.find(p=>p.name==="Preenchimento Labial")?.status,"active");
assert.equal(premium.find(p=>p.nome==="UltraTox Advanced")?.status,"ativo");
for(const model of models) for(const p of model.procedures_included||[]) {
  assert.ok(!p.procedure_id || procedures.some(proc=>proc.id===p.procedure_id));
}
for(const type of Object.keys(catalogExamples)) for(const record of await demo.entities[type].list()) {
  assert.ok(!record.pdf_url && !record.patient_id && !record.created_by);
}
const item = procedures[0];
await demo.entities.Procedure.update(item.id,{status:"inactive"});
assert.equal((await demo.entities.Procedure.filter({status:"active"})).length,16);
assert.equal((await demo.entities.Procedure.get(item.id)).name,item.name);
assert.equal((await createDemo().entities.Procedure.filter({status:"active"})).length,17);
assert.equal((await demo.entities.Patient.list()).length,3);
assert.equal((await demo.entities.DRELancamento.list()).length,0);
assert.equal((await demo.entities.Supply.list()).length,0);
console.log("OK 26 exemplos de catálogo, vínculos locais, exclusão reversível e demonstração sem dados anteriores");
