import {plan,reserve,receipt,rows,blocked} from '../../shared/horarios.js';
import { createClientFromRequest } from "npm:@base44/sdk@0.8.74";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const emailNorm = v => String(v || "").trim().toLowerCase();
    const authUser = async () => await base44.auth.me().catch(e => e.status === 401 || e.status === 403 ? null : Promise.reject(e));
    const db = base44.asServiceRole.entities;
    const clinicInfo = async () => {
      const cs = await db.ClinicSettings.list("-created_date", 1);
      return cs?.[0] ? { whatsapp: cs[0].whatsapp || cs[0].phone || "", clinic_name: cs[0].clinic_name || "" } : {};
    };

    // Convite a um paciente cadastrado. Código aleatório, expiração e login com o e-mail do cadastro.
    if (action === "gerar_link") {
      const user = await authUser();
      if (!user) return Response.json({error:"Entre na plataforma."},{status:401});
      if (user.role !== "admin") {
        const links = await db.ClinicUser.filter({email:user.email,status:"ativo"});
        if (links.length !== 1 || !["gestor","recepcao","profissional","profissional_clinico_premium"].includes(links[0].perfil)) return Response.json({error:"Acesso restrito à equipe autorizada."},{status:403});
      }
      const patient = typeof body.patient_id === "string" ? await db.Patient.get(body.patient_id).catch(e=>e.status===404?null:Promise.reject(e)) : null;
      if (!patient || patient.status === "inactive") return Response.json({error:"Paciente não disponível."},{status:404});
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm(patient.email))) return Response.json({error:"Cadastre e confira o e-mail do paciente antes de enviar o convite."},{status:400});
      const expires = new Date(Date.now() + 72 * 3600000).toISOString();
      const accessToken = crypto.randomUUID();
      const existing = await db.PatientPortalAccess.filter({patient_id:patient.id,mode:"invitation",status:"ativo"});
      for (const old of existing) await db.PatientPortalAccess.update(old.id,{status:"revogado"});
      await db.PatientPortalAccess.create({
        patient_id: patient.id, patient_name:patient.full_name,
        patient_email:emailNorm(patient.email), patient_phone:patient.whatsapp||patient.phone,
        access_token:accessToken, mode:"invitation", status:"ativo", expires_at:expires,
      });
      return Response.json({access_token:accessToken,expires_at:expires});
    }
    if (action === "resgatar" || action === "retomar") {
      const user = await authUser();
      if (!user?.email) return Response.json({error:"Entre ou crie uma conta usando o e-mail cadastrado na clínica."},{status:401});
      let a;
      if (action === "retomar") {
        const accesses=await db.PatientPortalAccess.filter({bound_user_id:user.id,mode:"session",status:"ativo"},"-created_date",10);
        a=accesses.find(x=>Date.parse(x.expires_at)>Date.now());
      } else {
        if (!/^[0-9a-f-]{36}$/i.test(token)) return Response.json({error:"Código inválido."},{status:400});
        const matches=await db.PatientPortalAccess.filter({access_token:token,status:"ativo"},"-created_date",2);
        if(matches.length===1)a=matches[0];
      }
      if (!a||!a.expires_at||!(Date.parse(a.expires_at)>Date.now()))return Response.json({error:"Convite indisponível ou expirado. Solicite um novo à clínica."},{status:403});
      const patient=await db.Patient.get(a.patient_id).catch(e=>e.status===404?null:Promise.reject(e));
      if(!patient||patient.status==="inactive"||emailNorm(user.email)!==emailNorm(patient.email)||emailNorm(a.patient_email)!==emailNorm(user.email)||(a.bound_user_id&&a.bound_user_id!==user.id))return Response.json({error:"O convite não corresponde à sua conta cadastrada."},{status:403});
      let sessionToken=a.access_token;
      if(a.mode!=="session") {
        if(action!=="resgatar")return Response.json({error:"Informe o convite."},{status:403});
        sessionToken=crypto.randomUUID();
        // Rotação invalida o código original; a sessão só pode ser usada pela conta vinculada.
        await db.PatientPortalAccess.update(a.id,{access_token:sessionToken,mode:"session",bound_user_id:user.id,redeemed_at:new Date().toISOString(),expires_at:new Date(Date.now()+30*86400000).toISOString()});
      }
      return Response.json({access_token:sessionToken,patient:{id:patient.id,full_name:patient.full_name},clinic:await clinicInfo()});
    }

    // ── ADMIN: listar fotos de evolução de uma paciente ─────
    if (action === "admin_fotos") {
      const user = await base44.auth.me();
      if (!user || user.role !== "admin") return Response.json({ error: "Acesso restrito a administradores." }, { status: 403 });
      const { patient_id } = body;
      if (!patient_id) return Response.json({ error: "patient_id obrigatório." }, { status: 400 });
      const imgs = await base44.asServiceRole.entities.DossieImagem.filter({ patient_id }, "-data_upload");
      const ev = imgs.filter(i => i.deleted !== true && ["antes", "depois", "evolucao", "analise_facial"].includes(i.categoria));
      return Response.json({ images: ev });
    }

    // ── ADMIN: exclusão lógica de foto ─────────────────────
    if (action === "admin_excluir_foto") {
      const user = await base44.auth.me();
      if (!user || user.role !== "admin") return Response.json({ error: "Acesso restrito a administradores." }, { status: 403 });
      const { imagem_id, motivo } = body;
      if (!imagem_id) return Response.json({ error: "imagem_id obrigatório." }, { status: 400 });
      const img = await base44.asServiceRole.entities.DossieImagem.get(imagem_id);
      if (!img) return Response.json({ error: "Imagem não encontrada." }, { status: 404 });
      await base44.asServiceRole.entities.DossieImagem.update(imagem_id, {
        deleted: true,
        deleted_at: new Date().toISOString(),
        deleted_by: user.email || user.full_name,
        deletion_reason: motivo || "Exclusão administrativa",
        portal_visible: false,
      });
      try {
        await base44.asServiceRole.entities.DossieLog.create({
          patient_id: img.patient_id,
          patient_name: img.patient_name,
          acao: "exclusao_foto_portal",
          tipo: "imagem",
          usuario: user.email || user.full_name,
          descricao: `Exclusão lógica de foto (${img.categoria})${motivo ? ": " + motivo : ""}.`,
          data_hora: new Date().toISOString(),
        });
      } catch (_) {}
      try {
        await base44.asServiceRole.entities.AuditLog.create({
          action: "delete",
          entity_type: "DossieImagem",
          entity_id: imagem_id,
          user_email: user.email || user.full_name,
          user_role: user.role || "admin",
          details: { motivo: motivo || "Exclusão administrativa de foto do portal", paciente_id: img.patient_id, exclusao_logica: true },
        });
      } catch (_) {}
      return Response.json({ ok: true });
    }

    // ── Validar token e resolver paciente ───────────────────
    async function resolvePatient() {
      if (!token) return { error: "Token de acesso ausente.", status: 401 };
      const user = await authUser();
      if (!user?.email) return {error:"Entre com sua conta de paciente.",status:401};
      const access = await base44.asServiceRole.entities.PatientPortalAccess.filter({ access_token: token }, "-created_date", 1);
      if (!access || access.length === 0) return { error: "Token inválido.", status: 401 };
      const a = access[0];
      if (a.mode !== "session" || a.bound_user_id !== user.id) return {error:"Resgate o convite com sua conta verificada.",status:403};
      if (a.status !== "ativo") return { error: "Acesso expirado ou revogado.", status: 403 };
      if (a.expires_at && new Date(a.expires_at) < new Date()) return { error: "Acesso expirado.", status: 403 };
      const patient = await base44.asServiceRole.entities.Patient.get(a.patient_id);
      if (!patient || patient.status === "inactive" || emailNorm(patient.email)!==emailNorm(user.email) || emailNorm(a.patient_email)!==emailNorm(user.email)) return { error: "Acesso não disponível para esta conta.", status: 403 };
      return { a, patient };
    }

    async function logEvent(patient, acao, tipo, descricao) {
      try {
        await base44.asServiceRole.entities.DossieLog.create({
          patient_id: patient.id,
          patient_name: patient.full_name,
          acao, tipo, usuario: "Portal da Paciente", descricao,
          data_hora: new Date().toISOString(),
        });
      } catch (_) {}
    }

    // ── VALIDATE ─────────────────────────────────────────────
    if (action === "validate") {
      const r = await resolvePatient();
      if (r.error) return Response.json({ error: r.error }, { status: r.status });
      const { a, patient } = r;
      await base44.asServiceRole.entities.PatientPortalAccess.update(a.id, { last_access_at: new Date().toISOString() });
      await logEvent(patient, "acesso_portal", "acesso", "Paciente acessou o Portal da Paciente.");
      let clinic = {};
      try {
        const cs = await base44.asServiceRole.entities.ClinicSettings.list();
        if (cs && cs.length > 0) clinic = { whatsapp: cs[0].whatsapp || cs[0].phone, clinic_name: cs[0].clinic_name };
      } catch (_) {}
      return Response.json({
        patient: { id: patient.id, full_name: patient.full_name, photo_url: "" },
        clinic,
      });
    }

    // ── Todas as ações seguintes exigem token válido ─────────
    const r = await resolvePatient();
    if (r.error) return Response.json({ error: r.error }, { status: r.status });
    const { patient } = r;
    const pid = patient.id;

    // ── HOME ────────────────────────────────────────────────
    if (action === "home") {
      return Response.json({
        patient: { id: patient.id, full_name: patient.full_name, photo_url: "" },
      });
    }

    // ── PLANO ───────────────────────────────────────────────
    if (action === "plano") {
      const treatments = await base44.asServiceRole.entities.PatientTreatment.filter({ patient_id: pid }, "portal_order");
      const visible = treatments.filter(t => t.portal_visible === true);
      return Response.json({ treatments: visible, all_count: treatments.length });
    }

    // ── AGENDAMENTOS ────────────────────────────────────────
    if (action === "agendamentos") {
      const appts = await base44.asServiceRole.entities.Appointment.filter({ patient_id: pid }, "start_time");
      const procedures = await base44.asServiceRole.entities.Procedure.filter({ status: "active" });
      return Response.json({ appointments: appts, procedures });
    }

    // ── DISPONIBILIDADE (horários ocupados na semana) ──────
    if (action === "disponibilidade") {
      const { start_date, end_date } = body;
      if (!start_date || !end_date) return Response.json({ error: "Intervalo de datas obrigatório." }, { status: 400 });
      const appts = await base44.asServiceRole.entities.Appointment.filter({
        status: { $in: ["scheduled", "confirmed", "in_progress"] },
        start_time: { $gte: start_date, $lt: end_date },
      });
      const busy = (appts || []).map(a => ({ start: a.start_time, end: a.end_time, professional_id: a.professional_id || null }));
      const mins=Date.parse(start_date),max=Date.parse(end_date);
      if(!Number.isFinite(mins)||!Number.isFinite(max)||max<=mins||max-mins>32*86400000)return Response.json({error:"Período inválido"},{status:400})
      const blocks=rows(await base44.asServiceRole.entities.BloqueioAgenda.list('-data_inicio',1000))
      for(let ms=mins;ms<max;ms+=3600000){
        const start=new Date(ms).toISOString(),end=new Date(ms+3600000).toISOString()
        if(blocks.some(b=>blocked(b,{start_time:start,end_time:end})))busy.push({start,end,professional_id:null})
      }
      return Response.json({busy,google_configured:false,google_busy:[]});
    }

    if (action === "agendar") {
      const { procedure_name, start_time, duration_minutes, notes, procedure_id, tipo } = body;
      if (!procedure_name || !start_time) return Response.json({ error: "Procedimento e horário são obrigatórios." }, { status: 400 });
      const candidate={patient_id:pid,start_time,duration_minutes:duration_minutes||60};
      const saved=await reserve(base44.asServiceRole.entities,candidate,true,()=>base44.asServiceRole.entities.Appointment.create({
        ...candidate, ...plan(candidate,body.email_opt_in),patient_name:patient.full_name,procedure_id:procedure_id||null,procedure_name,status:"scheduled",notes:notes||"Agendado via portal"
      }))
      if(saved.error)return Response.json({error:saved.error},{status:409})
      const appt=saved.item,start=new Date(appt.start_time)
      appt.receipt_state=await receipt(base44.asServiceRole,appt)
      await logEvent(patient, "solicitacao_agendamento", "documento", `Novo agendamento: ${procedure_name} em ${start.toLocaleString("pt-BR")}.`);
      return Response.json({ appointment: appt });
    }

    if (action === "remarcar" || action === "cancelar") {
      const { appointment_id, motivo, procedimento_vinculado } = body;
      const A=base44.asServiceRole.entities.Appointment; const alvo=appointment_id?await A.get(appointment_id).catch(()=>null):null; if(!alvo||alvo.patient_id!==pid)return Response.json({error:"Agendamento não encontrado."},{status:404});
      const tipo = action === "remarcar" ? "remarcacao" : "cancelamento";
      await base44.asServiceRole.entities.SolicitacaoCancelamento.create({
        appointment_id,
        patient_id: pid,
        patient_name: patient.full_name,
        tipo,
        motivo: motivo || "Solicitado pela paciente via Portal.",
        status: "pendente",
        solicitado_por: "paciente",
        procedimento_vinculado: procedimento_vinculado || null,
        observacoes: "Portal • Reserva "+appointment_id,
      });
      await A.updateMany({id:appointment_id,patient_id:pid,start_time:alvo.start_time},{$set:{reminder_state:"inativo",email_opt_in:false,reminder_key:crypto.randomUUID()}});
      await base44.asServiceRole.entities.DossieObservacao.create({
        patient_id: pid,
        patient_name: patient.full_name,
        observacao: `Solicitação de ${tipo} via Portal da Paciente. Motivo: ${motivo || "Não informado"}.`,
        categoria: "pos_venda",
        prioridade: "media",
        usuario: "Portal da Paciente",
        data_hora: new Date().toISOString(),
      });
      await logEvent(patient, `solicitacao_${tipo}`, "documento", `Solicitação de ${tipo} registrada.`);
      return Response.json({ ok: true });
    }

    // ── EVOLUÇÃO (fotos simples — retrocompatibilidade) ─────
    if (action === "evolucao") {
      const imgs = await base44.asServiceRole.entities.DossieImagem.filter({ patient_id: pid }, "-data_upload");
      const visible = imgs.filter(i =>
        i.portal_visible === true && i.deleted !== true &&
        ["antes", "depois", "evolucao", "analise_facial"].includes(i.categoria)
      );
      return Response.json({ images: visible });
    }

    // ── EVOLUÇÃO COMPLETA (linha do tempo da jornada) ──────
    if (action === "evolucao_full") {
      const [imgs, tratamentos, protocolos, appts, simulacoes, evolucoes, intakes, prontuarios] = await Promise.all([
        base44.asServiceRole.entities.DossieImagem.filter({ patient_id: pid }, "-data_upload"),
        base44.asServiceRole.entities.PatientTreatment.filter({ patient_id: pid }, "portal_order"),
        base44.asServiceRole.entities.PatientProtocol.filter({ patient_id: pid }, "-start_date"),
        base44.asServiceRole.entities.Appointment.filter({ patient_id: pid }, "start_time"),
        base44.asServiceRole.entities.FullFaceSimulation.filter({ patient_id: pid }, "-created_date"),
        base44.asServiceRole.entities.DossieEvolucao.filter({ patient_id: pid }, "-data_registro"),
        base44.asServiceRole.entities.IntakeScreening.filter({ patient_id: pid }, "-created_date"),
        base44.asServiceRole.entities.MedicalRecord.filter({ patient_id: pid }, "-record_date"),
      ]);

      const fotos = imgs.filter(i =>
        i.deleted !== true && i.portal_visible === true &&
        ["antes", "depois", "evolucao", "analise_facial"].includes(i.categoria)
      ).map(i => ({
        id: i.id, file_url: i.file_url, categoria: i.categoria,
        portal_category: i.portal_category || i.categoria,
        titulo: i.titulo, procedimento_vinculado: i.procedimento_vinculado,
        patient_note: i.patient_note, data_upload: i.data_upload, uploaded_by: i.uploaded_by,
      }));

      const sims = simulacoes.filter(s => s.status === "completed" && s.aprovada_dossie !== false && s.status !== "removido").map(s => ({
        id: s.id, original_image_url: s.original_image_url, generated_image_url: s.generated_image_url,
        created_date: s.created_date, protocol_type: s.protocol_type, intensity: s.intensity,
        patient_name: s.patient_name,
      }));

      const fotosAnalise = imgs.filter(i =>
        i.deleted !== true && i.portal_visible === true && i.categoria === "analise_facial"
      ).map(i => ({ id: i.id, file_url: i.file_url, titulo: i.titulo, data_upload: i.data_upload }));

      // Queixa/expectativa inicial
      let queixa = null;
      const intake = intakes[0];
      const evol = evolucoes[0];
      const pront = prontuarios[0];
      if (intake?.ai_output?.queixa_principal) queixa = { texto: intake.ai_output.queixa_principal, origem: "triagem" };
      else if (evol?.queixa_principal) queixa = { texto: evol.queixa_principal, origem: "avaliacao" };
      else if (pront?.chief_complaint) queixa = { texto: pront.chief_complaint, origem: "prontuario" };
      const expectativa = evol?.expectativa || null;

      // Procedimentos visíveis no portal
      const procsVisible = tratamentos.filter(t => t.portal_visible === true).map(t => ({
        id: t.id, nome: t.protocolo_nome, categoria: t.categoria, tipo: t.tipo, status: t.status,
        data_indicacao: t.data_indicacao, data_realizacao: t.data_realizacao,
        patient_friendly_description: t.patient_friendly_description,
        next_step_label: t.next_step_label, next_step_date: t.next_step_date,
      }));

      const procsProtocolos = protocolos.filter(p => p.status !== "cancelled").map(p => ({
        id: p.id, nome: p.protocol_name, status: p.status, start_date: p.start_date,
        expected_end_date: p.expected_end_date,
        sessions_completed: p.sessions_completed, total_sessions: p.total_sessions,
      }));

      const agendamentos = appts.filter(a => a.status !== "cancelled").map(a => ({
        id: a.id, procedure_name: a.procedure_name, start_time: a.start_time,
        end_time: a.end_time, status: a.status, professional_name: a.professional_name,
      }));

      return Response.json({
        entrada: {
          created_date: patient.created_date,
          source: patient.source,
          interest: patient.interest,
          notes: patient.notes || null,
        },
        queixa,
        expectativa,
        avaliacao: {
          intake_registrado: !!intake,
          avaliacao_realizada: !!evol || !!pront,
          procedimento_interesse: patient.interest || null,
        },
        simulacoes: sims,
        analise_facial: fotosAnalise,
        procedimentos: procsVisible,
        protocolos: procsProtocolos,
        agendamentos,
        fotos,
      });
    }

    // ── FALAR COM A EQUIPE (registro na área Minha Evolução) ─
    if (action === "falar_evolucao") {
      await base44.asServiceRole.entities.DossieObservacao.create({
        patient_id: pid,
        patient_name: patient.full_name,
        observacao: "Paciente clicou em WhatsApp na área Minha Evolução.",
        categoria: "pos_venda",
        prioridade: "media",
        usuario: "Portal da Paciente",
        data_hora: new Date().toISOString(),
      });
      await logEvent(patient, "contato_whatsapp_evolucao", "atendimento", "Paciente solicitou falar com a equipe pela aba Minha Evolução.");
      return Response.json({ ok: true });
    }

    if (action === "enviar_foto") {
      const { base64, file_name, file_type, titulo, descricao, procedimento_vinculado, patient_note } = body;
      if (!base64 || !file_name) return Response.json({ error: "Imagem e nome são obrigatórios." }, { status: 400 });
      // Limite de 8 MB no base64
      if (base64.length > 11 * 1024 * 1024) {
        return Response.json({ error: "Arquivo muito grande. Envie uma imagem de até 8 MB." }, { status: 413 });
      }
      const dataUrl = base64.startsWith("data:") ? base64 : `data:${file_type || "image/jpeg"};base64,${base64}`;
      const bin = atob(dataUrl.split(",")[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const file = new File([bytes], file_name, { type: file_type || "image/jpeg" });
      let file_url;
      try {
        const upload = await base44.asServiceRole.integrations.Core.UploadFile({ file });
        file_url = upload?.file_url;
      } catch (upErr) {
        return Response.json({ error: "Não foi possível enviar sua foto agora. Tente novamente ou fale com a equipe pelo WhatsApp." }, { status: 500 });
      }
      if (!file_url) {
        return Response.json({ error: "Não foi possível enviar sua foto agora. Tente novamente ou fale com a equipe pelo WhatsApp." }, { status: 500 });
      }
      const img = await base44.asServiceRole.entities.DossieImagem.create({
        patient_id: pid,
        patient_name: patient.full_name,
        categoria: "evolucao",
        titulo: titulo || "Foto de evolução enviada pela paciente",
        descricao: descricao || "",
        procedimento_vinculado: procedimento_vinculado || null,
        file_url,
        file_name,
        file_type: file_type || "image/jpeg",
        data_upload: new Date().toISOString(),
        uploaded_by: "Paciente",
        portal_visible: true,
        portal_category: "evolucao",
        patient_note: patient_note || "",
      });
      await logEvent(patient, "envio_foto_evolucao", "imagem", "Paciente enviou uma foto de evolução via Portal.");
      return Response.json({ image: img });
    }

    // ── TERMOS ──────────────────────────────────────────────
    if (action === "termos") {
      const docs = await base44.asServiceRole.entities.DossieDocumento.filter({ patient_id: pid });
      const visible = docs.filter(d => d.portal_visible === true || d.requires_patient_action === true);
      return Response.json({ documents: visible });
    }

    if (action === "assinar_termo") {
      const { documento_id } = body;
      if (!documento_id) return Response.json({ error: "Documento obrigatório." }, { status: 400 });
      const doc = await base44.asServiceRole.entities.DossieDocumento.get(documento_id);
      if (!doc || doc.patient_id !== pid) return Response.json({ error: "Documento não encontrado." }, { status: 404 });
      const sig = await base44.asServiceRole.entities.AssinaturaEletronica.create({
        patient_id: pid,
        patient_name: patient.full_name,
        documento_id: doc.id,
        documento_nome: doc.nome,
        documento_tipo: doc.tipo,
        documento_versao: doc.versao || "1.0",
        assinante_nome: patient.full_name,
        assinante_tipo: "paciente",
        declarou_leitura: true,
        concordou_termos: true,
        data_assinatura: new Date().toISOString(),
        status: "assinado",
        metodo_assinatura: "aceite_digital",
        user_agent: req.headers.get("user-agent") || "",
        dispositivo: (req.headers.get("user-agent") || "").includes("Mobile") ? "mobile" : "desktop",
      });
      await base44.asServiceRole.entities.DossieDocumento.update(documento_id, {
        status: "assinado_internamente",
        assinatura_id: sig.id,
        data_assinatura: new Date().toISOString(),
        origem_assinatura: "aceite_digital_portal",
      });
      await logEvent(patient, "aceite_termo_portal", "contrato", `Paciente aceitou digitalmente: ${doc.nome}.`);
      return Response.json({ signature: sig });
    }

    // ── CLUBE ───────────────────────────────────────────────
    if (action === "clube") {
      const clubs = await base44.asServiceRole.entities.PatientClub.filter({ patient_id: pid });
      const visible = clubs.filter(c => c.portal_visible !== false && c.status !== "encerrado");
      return Response.json({ clubs: visible });
    }

    // ── CONTEÚDOS (auto-seed se vazio) ──────────────────────
    if (action === "conteudos") {
      let contents = await base44.asServiceRole.entities.PortalContent.filter({ status: "ativo" }, "order");
      if (!contents || contents.length === 0) {
        const seeds = [
          { title: "O que significa buscar uma beleza natural", category: "Beleza natural", description: "Beleza natural é sobre respeitar a identidade de cada paciente, valorizando proporções, equilíbrio e expressão individual.", content: "A beleza natural não significa ausência de cuidado. Significa cuidar da aparência com critério, respeitando a identidade, os traços e a expressão de cada paciente.\n\nNa estética facial, o objetivo não deve ser transformar uma pessoa em outra, mas realçar aquilo que já existe de forma harmônica. Cada rosto possui proporções, movimentos, assimetrias naturais e características únicas. Por isso, um bom planejamento considera não apenas o procedimento, mas o conjunto: pele, estrutura facial, idade, histórico, expectativas e estilo pessoal.\n\nA Jornada da Beleza Natural parte da ideia de que beleza e equilíbrio caminham juntos. O cuidado estético deve trazer leveza, segurança e coerência, evitando exageros e preservando a individualidade.", order: 1 },
          { title: "Harmonização facial é planejamento, não exagero", category: "Harmonização facial", description: "A harmonização facial deve ser conduzida com análise, proporção e respeito à identidade da paciente.", content: "A harmonização facial é um conjunto de estratégias que busca melhorar a harmonia do rosto, considerando proporções, sustentação, contorno, pele e expressão.\n\nMais do que realizar procedimentos isolados, a harmonização exige planejamento. A indicação correta depende da avaliação individual, da estrutura facial, da queixa da paciente e do resultado desejado.\n\nQuando bem conduzida, a harmonização não precisa deixar o rosto artificial. O objetivo é criar equilíbrio, suavizar sinais de envelhecimento, valorizar pontos fortes e preservar a naturalidade. Cada etapa deve ser indicada com responsabilidade, respeitando limites anatômicos e expectativas reais.", order: 1 },
          { title: "Quando a toxina botulínica é indicada", category: "Toxina botulínica", description: "A toxina botulínica pode suavizar linhas de expressão e ajudar na prevenção de marcas mais profundas.", content: "A toxina botulínica é um dos procedimentos mais conhecidos na estética facial. Ela atua reduzindo temporariamente a contração de determinados músculos, ajudando a suavizar linhas de expressão e prevenir marcas mais profundas.\n\nPode ser indicada para regiões como testa, glabela, área dos olhos e outros pontos específicos, sempre após avaliação profissional. O objetivo não é paralisar a expressão, mas equilibrar movimento, suavidade e naturalidade.\n\nA aplicação deve ser personalizada. Cada paciente possui força muscular, expressões e necessidades diferentes. Por isso, a dose, os pontos e a estratégia devem ser definidos individualmente.", order: 1 },
          { title: "Preenchimento facial com naturalidade e proporção", category: "Preenchimentos", description: "O preenchimento pode restaurar volume, melhorar contornos e equilibrar proporções quando bem indicado.", content: "Os preenchimentos faciais podem ser utilizados para restaurar volume, melhorar contornos, suavizar sulcos e equilibrar proporções do rosto.\n\nA naturalidade depende da indicação correta, da técnica utilizada e do respeito à anatomia da paciente. Nem todo incômodo precisa de preenchimento, e nem todo rosto precisa de volume. Em muitos casos, o segredo está na precisão e na moderação.\n\nUm bom planejamento considera o rosto como um todo. Lábios, mento, mandíbula, malar, olheiras e sulcos devem ser avaliados dentro do conjunto facial, evitando resultados exagerados ou desconectados da identidade da paciente.", order: 1 },
          { title: "Bioestimuladores e a qualidade da pele", category: "Bioestimuladores", description: "Bioestimuladores podem auxiliar na firmeza, sustentação e melhora progressiva da qualidade da pele.", content: "Os bioestimuladores de colágeno são procedimentos voltados à melhora progressiva da qualidade da pele, firmeza e sustentação.\n\nDiferente de procedimentos que entregam volume imediato, os bioestimuladores trabalham estimulando respostas naturais do organismo ao longo do tempo. Por isso, fazem parte de uma estratégia de cuidado contínuo, especialmente em pacientes que buscam prevenção, rejuvenescimento e melhora da textura da pele.\n\nA indicação deve considerar idade, grau de flacidez, qualidade da pele, histórico da paciente e objetivo do tratamento. O resultado tende a ser progressivo e deve ser acompanhado em retornos definidos pela clínica.", order: 1 },
          { title: "Por que a qualidade da pele muda o resultado estético", category: "Skin Quality", description: "Uma pele bem cuidada valoriza qualquer tratamento facial e melhora a percepção global do resultado.", content: "A qualidade da pele é uma das bases mais importantes da estética facial. Textura, viço, hidratação, poros, manchas, linhas finas e luminosidade influenciam diretamente a percepção de beleza e saúde.\n\nMuitas vezes, antes de pensar em volume ou contorno, é necessário cuidar da pele. Procedimentos voltados para Skin Quality ajudam a melhorar o aspecto geral e a preparar a pele para outros tratamentos.\n\nUma pele mais saudável valoriza os resultados estéticos, traz mais naturalidade e contribui para uma aparência mais leve e equilibrada. Por isso, o cuidado com a pele deve fazer parte da jornada, e não ser tratado como algo secundário.", order: 1 },
          { title: "Como se preparar e se cuidar após um procedimento", category: "Cuidados antes e depois", description: "O resultado também depende dos cuidados antes e depois do atendimento.", content: "Os cuidados antes e depois de um procedimento são fundamentais para segurança, conforto e boa evolução.\n\nAntes do atendimento, é importante seguir as orientações da clínica, informar medicamentos em uso, alergias, histórico de saúde e procedimentos anteriores. Essas informações ajudam a profissional a conduzir o planejamento com mais segurança.\n\nApós o procedimento, a paciente deve respeitar as orientações recebidas, evitar manipular a região, observar sinais esperados e entrar em contato com a equipe sempre que tiver dúvida. Cada procedimento possui cuidados específicos, por isso as instruções devem ser seguidas de acordo com o tratamento realizado.", order: 1 },
          { title: "Mitos comuns sobre procedimentos estéticos", category: "Mitos e verdades", description: "Informação correta ajuda a paciente a tomar decisões mais seguras.", content: "Muitos mitos cercam os procedimentos estéticos. Um dos mais comuns é acreditar que todo procedimento deixa o rosto artificial. Na realidade, o resultado depende da indicação, da técnica, da quantidade utilizada e do planejamento individual.\n\nOutro mito é pensar que todas as pacientes precisam dos mesmos procedimentos. Cada rosto tem uma estrutura, uma necessidade e uma história. O que funciona para uma pessoa pode não ser indicado para outra.\n\nTambém é importante entender que estética não deve ser baseada em modismos. Tendências passam, mas a identidade facial permanece. Por isso, uma boa avaliação considera equilíbrio, segurança e naturalidade.", order: 1 },
          { title: "Por que a manutenção faz parte da jornada estética", category: "Manutenção dos resultados", description: "O cuidado estético não termina no procedimento; ele continua com acompanhamento e manutenção.", content: "A manutenção é uma parte importante da jornada estética. Muitos procedimentos possuem tempo de ação, evolução progressiva ou necessidade de acompanhamento periódico.\n\nRetornos e revisões ajudam a avaliar a resposta individual da paciente, acompanhar a evolução e definir os próximos passos com mais precisão.\n\nCuidar da beleza de forma natural envolve constância, planejamento e acompanhamento. A manutenção não deve ser vista apenas como repetição de procedimentos, mas como uma estratégia para preservar equilíbrio, qualidade da pele e harmonia ao longo do tempo.", order: 1 },
        ];
        await base44.asServiceRole.entities.PortalContent.bulkCreate(seeds.map(s => ({ ...s, status: "ativo" })));
        contents = await base44.asServiceRole.entities.PortalContent.filter({ status: "ativo" }, "order");
      }
      return Response.json({ contents });
    }

    // ── CUIDADOS (procedure) ────────────────────────────────
    if (action === "cuidados") {
      const { procedure_id } = body;
      if (!procedure_id) return Response.json({ procedure: null });
      const proc = await base44.asServiceRole.entities.Procedure.get(procedure_id);
      return Response.json({ procedure: proc });
    }

    // ── FALAR COM A EQUIPE ──────────────────────────────────
    if (action === "falar") {
      const { motivo } = body;
      await base44.asServiceRole.entities.DossieObservacao.create({
        patient_id: pid,
        patient_name: patient.full_name,
        observacao: `Contato solicitado via Portal. Motivo: ${motivo || "Não informado"}. Origem: Portal da Paciente.`,
        categoria: "pos_venda",
        prioridade: "media",
        usuario: "Portal da Paciente",
        data_hora: new Date().toISOString(),
      });
      await logEvent(patient, "contato_whatsapp_portal", "atendimento", `Paciente solicitou contato: ${motivo}.`);
      return Response.json({ ok: true });
    }

    // ── CLIQUE EM WHATSAPP (registro padronizado) ──────────
    if (action === "whatsapp_click") {
      const { origem } = body;
      await base44.asServiceRole.entities.DossieObservacao.create({
        patient_id: pid,
        patient_name: patient.full_name,
        observacao: `paciente clicou para falar no WhatsApp pela Jornada da Beleza Natural${origem ? ` (${origem})` : ""}`,
        categoria: "pos_venda",
        prioridade: "media",
        usuario: "Portal da Paciente",
        data_hora: new Date().toISOString(),
      });
      return Response.json({ ok: true });
    }

    return Response.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || "Erro interno do portal." }, { status: 500 });
  }
});