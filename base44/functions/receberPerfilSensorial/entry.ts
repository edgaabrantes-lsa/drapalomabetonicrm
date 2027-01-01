import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-SensorlyFlow-Secret, X-SensorFlow-Secret, X-Submission-ID',
};

Deno.serve(async (req) => {
  // Não registrar payload, identificadores, tokens, URL ou erros de terceiros.

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS });

  try {
    // ── AUTH: aceita header X-SensorlyFlow-Secret, X-SensorFlow-Secret, Authorization, ou query param api_key ──
    // Tenta CRM_WEBHOOK_SECRET primeiro, fallback para SENSORFLOW_API_KEY
    const expectedKey = Deno.env.get('CRM_WEBHOOK_SECRET') || Deno.env.get('SENSORFLOW_API_KEY');
    const url = new URL(req.url);
    const receivedKey =
      req.headers.get('X-SensorlyFlow-Secret') ||
      req.headers.get('X-SensorFlow-Secret') ||
      req.headers.get('x-sensorlyflow-secret') ||
      req.headers.get('x-sensorflow-secret') ||
      req.headers.get('Authorization')?.replace('Bearer ', '') ||
      null; // Segredos nunca devem ser aceitos em parâmetros de URL.

    if (!expectedKey) {
      console.error('[SENSORFLOW] Configuração indisponível.');
      return Response.json({ error: 'Server configuration error' }, { status: 503, headers: CORS_HEADERS });
    }
    if (!receivedKey || receivedKey !== expectedKey) {
      return Response.json({ error: 'Unauthorized' }, { status: 401, headers: CORS_HEADERS });
    }

    // ── PARSE BODY ──
    let body;
    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      body = await req.json();
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const text = await req.text();
      body = Object.fromEntries(new URLSearchParams(text));
    } else {
      const text = await req.text();
      try { body = JSON.parse(text); } catch { body = {}; }
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({error:"Invalid payload"},{status:400,headers:CORS_HEADERS});


    // ── VALIDAÇÃO MÍNIMA ──
    const nome      = body.client_name     || body.nome     || body.name     || body.full_name     || body.paciente?.nome_completo || '';
    const cpf       = body.client_cpf      || body.cpf      || body.document_number || body.paciente?.cpf || '';
    const telefone  = body.client_phone    || body.telefone || body.phone    || body.whatsapp      || body.paciente?.telefone || body.paciente?.telefone_whatsapp || '';
    const email     = body.client_email    || body.email    || body.paciente?.email || '';
    const nascimento= body.client_birthdate|| body.data_nascimento || body.birthdate || body.birth_date || '';
    const cidade    = body.cidade          || body.city     || body.paciente?.cidade || '';
    const interesse = body.interesse       || body.procedimento_interesse || body.interest || body.paciente?.interesse || '';

    if (!nome && !telefone && !email) {

      return Response.json({ error: 'Bad Request: payload must contain at least name, phone or email' }, { status: 400, headers: CORS_HEADERS });
    }


    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    const cleanPhone = (p) => p ? String(p).replace(/\D/g, '') : '';
    const cleanCpf   = (c) => c ? String(c).replace(/\D/g, '') : '';
    const telClean   = cleanPhone(telefone);

    // ── BUSCA DE PACIENTE EXISTENTE ──
    let existing = [];

    // 1. Por CPF
    if (cpf && cleanCpf(cpf).length >= 11) {
      const r1 = await svc.entities.Patient.filter({ document_number: cpf });
      const r2 = r1.length === 0 ? await svc.entities.Patient.filter({ document_number: cleanCpf(cpf) }) : r1;
      existing = r2;

    }

    // 2. Por e-mail
    if (existing.length === 0 && email) {
      existing = await svc.entities.Patient.filter({ email });

    }

    // 3. Por telefone (formato original e normalizado)
    if (existing.length === 0 && telefone) {
      const byPhone1 = await svc.entities.Patient.filter({ phone: telefone });
      const byPhone2 = byPhone1.length === 0 && telClean ? await svc.entities.Patient.filter({ phone: telClean }) : byPhone1;
      const byWa1    = byPhone2.length === 0 ? await svc.entities.Patient.filter({ whatsapp: telefone }) : byPhone2;
      const byWa2    = byWa1.length === 0 && telClean ? await svc.entities.Patient.filter({ whatsapp: telClean }) : byWa1;
      existing = byWa2;

    }

    let patientId;
    let isNew = false;

    if (existing.length > 0) {
      patientId = existing[0].id;


      // Atualizar campos vazios
      const updates = {};
      if (nome      && !existing[0].full_name)        updates.full_name       = nome;
      if (telefone  && !existing[0].phone)             updates.phone           = telefone;
      if (email     && !existing[0].email)             updates.email           = email;
      if (nascimento&& !existing[0].birth_date)        updates.birth_date      = nascimento;
      if (cpf       && !existing[0].document_number)  updates.document_number = cpf;
      if (interesse && !existing[0].interest)          updates.interest        = interesse;
      if (cidade    && !existing[0].address?.city)     updates.address        = { ...(existing[0].address || {}), city: cidade };
      if (Object.keys(updates).length > 0) {
        await svc.entities.Patient.update(patientId, updates);

      } else {

      }
    } else {
      // Criar novo paciente
      isNew = true;
      const novoPatient = {
        full_name:       nome || `Lead SensorFlow ${new Date().toLocaleDateString('pt-BR')}`,
        phone:           telefone || '',
        email:           email || '',
        birth_date:      nascimento || '',
        document_number: cpf || '',
        source:          'other',
        dossie_status:   'lead',
        interest:        interesse || '',
        tags:            ['SensorFlow'],
        notes:           `Cadastrado automaticamente via SensorlyFlow em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
      };
      if (cidade) novoPatient.address = { city: cidade };
      const created = await svc.entities.Patient.create(novoPatient);
      patientId = created.id;

    }

    // ── PERFIL SENSORIAL ──
    // Campos extras além dos mapeados são salvos no hospitality_summary
    const camposMapeados = new Set([
      'client_name','nome','patient_name','name','full_name',
      'client_cpf','cpf','document_number','paciente',
      'client_phone','telefone','phone','whatsapp',
      'client_email','email',
      'client_birthdate','data_nascimento','birthdate','birth_date',
      'cidade','city','interesse','procedimento_interesse','interest',
      'submission_id','form_source','url_origem','dispositivo','navegador','crm_status',
      'appointment_periods','beverage_preferences','food_preferences','dietary_restrictions',
      'environment_preferences','temperature_preference','likes_aromas','aroma_preferences',
      'service_style','hospitality_summary','lgpd_consent','lgpd_consent_date','lgpd_consent_version',
    ]);

    const camposExtras = {};
    for (const [key, val] of Object.entries(body)) {
      if (!camposMapeados.has(key) && val !== null && val !== undefined && val !== '') {
        camposExtras[key] = val;
      }
    }

    const extrasSummary = Object.keys(camposExtras).length > 0
      ? '\n\nDados adicionais: ' + Object.entries(camposExtras).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ')
      : '';

    const perfilData = {
      patient_id:              patientId,
      patient_name:            nome || existing?.[0]?.full_name || '',
      submission_id:           body.submission_id || req.headers.get('X-Submission-ID') || crypto.randomUUID(),
      appointment_periods:     toArray(body.appointment_periods),
      beverage_preferences:    toArray(body.beverage_preferences),
      food_preferences:        toArray(body.food_preferences),
      dietary_restrictions:    toArray(body.dietary_restrictions),
      environment_preferences: toArray(body.environment_preferences),
      temperature_preference:  body.temperature_preference || '',
      likes_aromas:            body.likes_aromas === true || body.likes_aromas === 'true',
      aroma_preferences:       toArray(body.aroma_preferences),
      service_style:           body.service_style || '',
      hospitality_summary:     (body.hospitality_summary || '') + extrasSummary,
      lgpd_consent:            body.lgpd_consent === true || body.lgpd_consent === 'true',
      lgpd_consent_date:       body.lgpd_consent_date || new Date().toISOString(),
      lgpd_consent_version:    body.lgpd_consent_version || '',
      form_source:             body.form_source || 'SensorlyFlow',
      url_origem:              body.url_origem || '',
      dispositivo:             body.dispositivo || '',
      navegador:               body.navegador || '',
      crm_status:              isNew ? 'novo_lead' : 'atualizado',
    };

    const existingPerfil = await svc.entities.PerfilSensorial.filter({ patient_id: patientId });
    if (existingPerfil.length > 0) {
      await svc.entities.PerfilSensorial.update(existingPerfil[0].id, perfilData);

    } else {
      const criado = await svc.entities.PerfilSensorial.create(perfilData);

    }

    // ── ENVIO DE E-MAIL AUTOMÁTICO VIA GMAIL ──
    try {
      // Destinatário por clínica: cada cliente usa o e-mail cadastrado em Configurações.
      // Não existe destinatário global, evitando envio de dados de uma clínica a outra.
      const configuracoes = await svc.entities.ClinicSettings.list('-created_date', 1);
      const DESTINATARIO = String(configuracoes?.[0]?.email || '').trim().toLowerCase();
        if (!DESTINATARIO || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(DESTINATARIO)) throw new Error('Notificação clínica desativada');

      // Notificação mínima: o perfil e os dados do paciente ficam no dossiê.
      const subject = 'HEALTHIVO — Novo preenchimento SensorFlow';
      const textBody = 'Novo perfil recebido. Entre no ambiente autenticado da clínica para consultar o dossiê.';
      const htmlBody = '<p>Novo perfil recebido. Entre no ambiente autenticado da clínica para consultar o dossiê.</p>';

      // Obter token do Gmail (conector compartilhado)
      const { accessToken } = await svc.connectors.getConnection('gmail');

      // Construir mensagem MIME (RFC 2822)
      const boundary = 'sensorflow_' + crypto.randomUUID().replace(/-/g, '');
      const mimeMessage = [
        `To: ${DESTINATARIO}`,
        `Subject: =?utf-8?B?${utf8ToBase64(subject)}?=`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        utf8ToBase64(textBody),
        `--${boundary}`,
        'Content-Type: text/html; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        utf8ToBase64(htmlBody),
        `--${boundary}--`,
      ].join('\r\n');

      // Codificar para base64url (exigido pela Gmail API)
      const rawMessage = b64urlEncode(mimeMessage);

      // Enviar via Gmail API
      const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawMessage }),
      });

      if (!sendRes.ok) console.warn('[SENSORFLOW] Falha na notificação.', sendRes.status);
    } catch {
      console.warn('[SENSORFLOW] Notificação indisponível.');
    }

    return Response.json({
      success: true,
      action: isNew ? 'patient_created' : 'patient_updated',
      perfil_sensorial: existingPerfil?.length > 0 ? 'updated' : 'created',
    }, { status: isNew ? 201 : 200, headers: CORS_HEADERS });

  } catch {
    console.error('[SENSORFLOW] Falha no processamento.');
    return Response.json({ error: 'Processing failed' }, { status: 500, headers: CORS_HEADERS });
  }
});

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
  return [String(val)];
}

// ── Helpers para codificação MIME/Gmail ──
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}