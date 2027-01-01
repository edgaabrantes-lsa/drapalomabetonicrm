import {Gestor} from "@/components/SanTools";
import React from "react";
import { OpticalPilot, OpticalLayer } from "@/components/healthivo/OpticalPilot";
import { useReducedMotion } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, startOfDay, endOfDay, startOfMonth, endOfMonth, parseISO } from "date-fns";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { T, S } from "@/lib/designTokens";
import { fmtBRL } from "@/lib/dreUtils";
import { agendaList } from "@/lib/agendaApi";
import { useDashboardFinanceiro } from "@/hooks/useDashboardFinanceiro";
import { usePermissions } from "@/lib/PermissionsContext";

/* ── KPI Card ── */
const KpiCard = ({ title, value, subtitle, accent = false }) => (
  <div className="svPlate hv-liquid-card w-full min-w-0" style={{
    ...S.card,
    borderLeft: accent ? `2px solid ${T.gold}` : `1px solid ${T.border}`,
    borderRadius: 8,
  }}>
    <OpticalLayer />
    <p className="text-[11px]" style={S.label}>{title}</p>
    <p className="text-[20px] md:text-[24px] font-semibold text-[var(--color-text-primary)] mt-2">{value}</p>
    {subtitle && <p style={{ ...S.pageSubtitle, marginTop: 4 }}>{subtitle}</p>}
  </div>
);

/* ── Section block ── */
const Section = ({ title, children, action }) => (
  <div className="svPlate hv-liquid-card w-full min-w-0" style={S.card}>
    <OpticalLayer />
    <div className="flex justify-between items-center mb-4">
      <p style={S.sectionTitle}>{title}</p>
      {action}
    </div>
    {children}
  </div>
);

/* ── Appointment row ── */
const AppRow = ({ apt }) => {
  let time = "—";
  try { time = format(parseISO(apt.start_time), "HH:mm"); } catch {}
  return (
    <div className="flex items-center gap-2 md:gap-4 py-2.5 border-b" style={{
      borderBottom: `1px solid ${T.borderLight}`,
    }}>
      <span className="text-[11px] md:text-[12px] flex-shrink-0 w-[40px] md:w-[45px]" style={{ ...S.label, letterSpacing: 0, textTransform: "none", color: T.textMuted }}>
        {time}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-[var(--color-text-primary)] truncate">
          {apt.patient_name}
        </p>
        <p className="text-[11px] uppercase mt-0.5" style={{ ...S.label, marginTop: 2 }}>
          {apt.procedure_name || "—"}
        </p>
      </div>
      {apt.price > 0 && (
        <span className="text-[12px] md:text-[13px] font-medium text-[var(--color-text-primary)] flex-shrink-0">
          R$ {apt.price.toLocaleString("pt-BR")}
        </span>
      )}
    </div>
  );
};

/* ── Chart tooltip ── */
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 6, padding: "10px 14px" }}>
      <p style={{ ...S.label, marginBottom: 6 }}>{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ ...S.value, fontSize: 13, color: p.color }}>
          {p.name}: R$ {Number(p.value).toLocaleString("pt-BR")}
        </p>
      ))}
    </div>
  );
};

const PIE_COLORS = ["#B8FF36", "#83C9FA", "#536684", "#BEBAFF", "#54D8BA"];
const PIE_LIGHTS = ["#EBFFB5", "#D4EBFF", "#99B6DE", "#E0DAFF", "#B8F7E8"];
const PIE_DEEPS = ["#75AB12", "#3985B5", "#303D59", "#7467BD", "#198B79"];

export default function Dashboard() {
  const reduzirMovimento = useReducedMotion();
  const today      = new Date();
  const monthStart = startOfMonth(today);
  const monthEnd   = endOfMonth(today);

  const { data: todayApts = [] } = useQuery({
    queryKey: ["dashboard-agenda-hoje"],
    queryFn: () => agendaList({
      start: startOfDay(today).toISOString(),
      end: endOfDay(today).toISOString(),
      limit: 200,
    }).then(r => r.items || []),
    refetchInterval: 60000,
  });
  const { data: patients = [] } = useQuery({ queryKey: ["patients"], queryFn: () => base44.entities.Patient.list("-created_date", 1000) });
  const { data: leads = [] }    = useQuery({ queryKey: ["leads"],    queryFn: () => base44.entities.Lead.list("-created_date", 100) });
  const { data: supplies = [] } = useQuery({ queryKey: ["supplies"], queryFn: () => base44.entities.Supply.list() });
  const { hasAction } = usePermissions();
  const podeVerFinanceiro = hasAction("ver_financeiro");
  const { hoje, mes, serie, procedimentos, metaValor, metaPct, taxaRecebimento } = useDashboardFinanceiro();

  const lowStock    = supplies.filter(s => s.current_stock <= (s.minimum_stock || 5));
  const newLeads    = leads.filter(l => { try { const d = parseISO(l.created_date); return d >= monthStart && d <= monthEnd; } catch { return false; } });

  // Indicadores reais
  const totalLeads = leads.length || 1;
  const convertedLeads = patients.filter(p => p.source !== undefined).length;
  const taxaConversao = Math.min(100, Math.round((convertedLeads / totalLeads) * 100));

  const indicators = podeVerFinanceiro ? [
    { label: "Taxa de Conversão",  value: taxaConversao },
    { label: "Taxa de Recebimento", value: Math.round(taxaRecebimento) },
    { label: "Meta Mensal",         value: Math.round(metaPct) },
  ] : [{label:"Taxa de Conversão",value:taxaConversao}];

  return (
    <OpticalPilot>
    <div className="w-full min-w-0" style={S.pageWrapper}>
<Gestor agenda={todayApts} leads={leads} low={lowStock.length}/>

      {/* ── Cabeçalho ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6" style={{ marginBottom: 20 }}>
        <div className="min-w-0">
          <h1 className="text-2xl md:text-[24px] font-semibold tracking-tight text-[var(--color-text-primary)] m-0">Visão geral</h1>
          <p style={{ ...S.pageSubtitle, marginTop: 4 }}>Visão geral de desempenho clínico e financeiro</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <Link to={createPageUrl("Agenda")} className="healthivo-material-button hv-liquid-action hv-liquid-primary flex-1 md:flex-none" style={{ ...S.btnPrimary, textDecoration: "none" }}>
            <OpticalLayer radius={15} /><span>Nova Consulta</span>
          </Link>
          <Link to={createPageUrl("Patients")} className="healthivo-material-button hv-liquid-action flex-1 md:flex-none" style={{ ...S.btnGhost, textDecoration: "none" }}>
            <OpticalLayer radius={15} /><span>Novo Paciente</span>
          </Link>
        </div>
      </div>

      {/* ── KPIs financeiros (apenas perfis com acesso financeiro) ── */}
      {podeVerFinanceiro && (
        <>
          <div className="flex items-baseline justify-between flex-wrap gap-2 mb-3">
            <p style={S.sectionTitle}>Financeiro</p>
            <p style={S.pageSubtitle}>Pagamentos confirmados (realizado)</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6">
            <KpiCard title="Recebido Hoje" value={fmtBRL(hoje.recebido)} subtitle={`${hoje.recebimentos} recebimento(s) hoje`} />
            <KpiCard title="Lucro Hoje" value={fmtBRL(hoje.lucro)} subtitle={`Margem de ${hoje.margem.toFixed(1)}%`} accent />
            <KpiCard title="Recebido no Mês" value={fmtBRL(mes.recebido)} subtitle="receita bruta do mês" />
            <KpiCard title="Despesas do Mês" value={fmtBRL(mes.despesas)} subtitle="custos e despesas pagos" />
            <KpiCard title="Lucro do Mês" value={fmtBRL(mes.lucro)} subtitle={`Margem de ${mes.margem.toFixed(1)}%`} accent />
            <KpiCard
              title="Margem do Mês"
              value={`${mes.margem.toFixed(1)}%`}
              subtitle={metaValor > 0 ? `Meta de faturamento: ${fmtBRL(metaValor)}` : "margem líquida do mês"}
            />
          </div>
        </>
      )}

      {/* ── KPIs operacionais ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6">
        <KpiCard title="Agenda Hoje" value={todayApts.length} subtitle="consultas marcadas" />
        <KpiCard title="Pacientes Ativos" value={patients.filter(p => p.status === "active").length} subtitle="cadastros no sistema" />
        <KpiCard title="Leads do Mês" value={newLeads.length} subtitle="captados este mês" />
      </div>

      {/* ── Gráficos ── */}
      {podeVerFinanceiro && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4 mb-6">

          {/* Receita vs Despesas */}
          <div className="healthivo-surface hv-liquid-card lg:col-span-2" style={S.card}>
            <OpticalLayer />
            <p style={S.sectionTitle}>Receita vs Despesas</p>
            <p style={{ ...S.pageSubtitle, marginBottom: 16 }}>Últimos 6 meses</p>
            <div className="h-[200px] md:h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={serie} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="var(--hv-chart-accent)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="var(--hv-chart-accent)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gD" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor={T.textMuted} stopOpacity={0.1} />
                      <stop offset="95%" stopColor={T.textMuted} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke={T.borderLight} vertical={false} />
                  <XAxis dataKey="mes" tick={{ fontFamily: T.font, fontSize: 11, fill: T.textMuted }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontFamily: T.font, fontSize: 11, fill: T.textMuted }} axisLine={false} tickLine={false} tickFormatter={v => `${v/1000}k`} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="receita" name="Receita"  stroke="var(--hv-chart-accent)" strokeWidth={2.2} fill="url(#gR)" isAnimationActive={!reduzirMovimento} />
                  <Area type="monotone" dataKey="despesas" name="Despesas" stroke={T.textMuted} strokeWidth={1}   fill="url(#gD)" isAnimationActive={!reduzirMovimento} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Procedimentos */}
          <div className="svPlate hv-liquid-card w-full min-w-0" style={S.card}>
            <OpticalLayer />
            <p style={S.sectionTitle}>Procedimentos</p>
            <p style={{ ...S.pageSubtitle, marginBottom: 12 }}>Recebimentos do mês</p>
            <div className="h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    {PIE_COLORS.map((color,i)=><linearGradient key={i} id={`hvPie${i}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={PIE_LIGHTS[i]}/>
                      <stop offset="42%" stopColor={color}/>
                      <stop offset="100%" stopColor={PIE_DEEPS[i]}/>
                    </linearGradient>)}
                  </defs>
                  <Pie data={procedimentos} cx="50%" cy="50%" innerRadius={43} outerRadius={70} paddingAngle={3} cornerRadius={5} dataKey="value" stroke="var(--hv-chart-edge)" strokeWidth={1} isAnimationActive={!reduzirMovimento} animationDuration={700}>
                    {procedimentos.map((_, i) => <Cell key={i} fill={`url(#hvPie${i % PIE_COLORS.length})`} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 6, fontFamily: T.font, fontSize: 12 }}
                    formatter={v => [`${v}%`]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {procedimentos.length === 0 && (
              <p style={{ ...S.pageSubtitle, textAlign: "center", padding: "12px 0" }}>Sem recebimentos no mês</p>
            )}
            <div className="mt-3 flex flex-col gap-1.5">
              {procedimentos.map((item, i) => (
                <div key={item.name} className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="text-[12px] text-[#B0B0B0]">{item.name}</span>
                  </div>
                  <span className="text-[12px] font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                    {fmtBRL(item.valor)} <span className="text-[#666666]">{item.value}%</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Linha inferior ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4 mb-6">

        {/* Agenda de hoje */}
        <Section
          title="Agenda de Hoje"
          action={
            <Link to={createPageUrl("Agenda")} style={{ textDecoration: "none" }}>
              <span className="text-[12px] text-[#666666] cursor-pointer">Ver agenda</span>
            </Link>
          }
        >
          <div className="max-h-[400px] overflow-y-auto">
            {todayApts.length > 0
              ? todayApts.slice(0, 6).map(a => <AppRow key={a.id} apt={a} />)
              : <p style={{ ...S.pageSubtitle, textAlign: "center", padding: "24px 0" }}>Nenhuma consulta hoje</p>
            }
          </div>
        </Section>

        {/* Leads + Estoque */}
        <div className="flex flex-col gap-3 md:gap-4">
          {lowStock.length > 0 && (
            <div className="w-full min-w-0" style={{ ...S.card, borderLeft: `2px solid ${T.danger}` }}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#EF4444] mb-3">Estoque Abaixo do Mínimo</p>
              {lowStock.slice(0, 3).map(item => (
                <div key={item.id} className="flex justify-between mb-1.5">
                  <span className="text-[13px] text-[#B0B0B0]">{item.name}</span>
                  <span className="text-[12px] text-[#EF4444]">{item.current_stock} {item.unit}</span>
                </div>
              ))}
            </div>
          )}

          <Section
            title="Leads Recentes"
            action={
              <Link to={createPageUrl("CRM")} style={{ textDecoration: "none" }}>
                <span className="text-[12px] text-[#666666] cursor-pointer">Ver CRM</span>
              </Link>
            }
          >
            {leads.slice(0, 4).map(lead => (
              <div key={lead.id} className="flex items-center gap-3 py-2.5 border-b" style={{ borderBottom: `1px solid ${T.borderLight}` }}>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-[var(--color-text-primary)] truncate">{lead.name}</p>
                  <p className="text-[12px] text-[#666666] mt-0.5">
                    {lead.interest?.slice(0, 2).join(", ") || "Interesse a definir"}
                  </p>
                </div>
                {lead.priority === "vip" && (
                  <span className="text-[10px] font-semibold text-[#C8A96A] tracking-wider">VIP</span>
                )}
              </div>
            ))}
            {leads.length === 0 && <p style={{ ...S.pageSubtitle, textAlign: "center", padding: "24px 0" }}>Nenhum lead cadastrado</p>}
          </Section>
        </div>
      </div>

      {/* ── Indicadores ── */}
      {podeVerFinanceiro && (
        <div className="svPlate hv-liquid-card w-full min-w-0" style={S.card}>
          <OpticalLayer />
          <p style={{ ...S.sectionTitle, marginBottom: 20 }}>Indicadores de Performance</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {indicators.map(item => (
              <div key={item.label} className="w-full min-w-0">
                <div className="flex justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">{item.label}</span>
                  <span className="text-[13px] font-medium text-[var(--color-text-primary)]">{item.value}%</span>
                </div>
                <div className="h-0.5 bg-[#1E1E1E] rounded-full">
                  <div className="h-0.5 rounded-full transition-all duration-500" style={{
                    width: `${item.value}%`,
                    backgroundColor: item.value >= 90 ? T.success : T.gold,
                  }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
    </OpticalPilot>
  );
}
