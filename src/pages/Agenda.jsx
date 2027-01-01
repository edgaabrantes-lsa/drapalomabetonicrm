import FirstConsultationInbox from "@/components/agenda/FirstConsultationInbox";
import {Espera} from "@/components/SanTools";
import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  format, parseISO, startOfWeek, endOfWeek, eachDayOfInterval,
  addDays, addWeeks, subWeeks, addMonths, subMonths,
  isSameDay, isToday, setHours, setMinutes,
  startOfMonth, endOfMonth, startOfDay, endOfDay
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link } from "react-router-dom";
import {
  Plus, ChevronLeft, ChevronRight, Clock, User,
  Calendar as CalendarIcon, List, Grid3X3, LayoutGrid, ClipboardList
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import useAgendaRealtime from "@/hooks/useAgendaRealtime";
import SemanaMobile from "@/components/agenda/SemanaMobile";
import DiaAgendamentosSheet from "@/components/agenda/DiaAgendamentosSheet";
import { usePermissions } from "@/lib/PermissionsContext";
import {
  agendaList, agendaListPeriodo, agendaCreate, agendaUpdate, agendaDelete,
  bloqueiosList, bloqueioCreate, bloqueioDelete,
} from "@/lib/agendaApi";
import BloqueioOverlay from "@/components/agenda/BloqueioOverlay";
import BloqueiosModal from "@/components/agenda/BloqueiosModal";
import { T, statusDot } from "@/lib/agendaTokens";
import { bloqueiosDoDia, conflitoBloqueio, rotuloHorario } from "@/lib/agendaBloqueios";

const HOUR_HEIGHT = 64;
const DAY_START = 8;
const DAY_END = 20;

const CATEGORIAS_TRATAMENTO = ["preenchimento", "toxina", "fios", "bioestimulador", "enzimas", "microagulhamento"];

const timeSlots = Array.from({ length: (DAY_END - DAY_START) * 2 }, (_, i) => {
  const hour = DAY_START + Math.floor(i / 2);
  const mins = (i % 2) * 30;
  return `${String(hour).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
});

// ── Appointment Form ─────────────────────────────────────────
const AppointmentForm = ({ appointment, patients, procedures = [], protocols = [], professionals, rooms, bloqueios = [], onSave, onClose }) => {
  const [formData, setFormData] = useState(appointment || {
    patient_id: "", patient_name: "", professional_id: "", professional_name: "",
    room_id: "", procedure_id: "", protocol_id: "", procedure_name: "",
    start_time: "", duration_minutes: 60, status: "scheduled", notes: "", price: 0
  });
  const [tipoSelecao, setTipoSelecao] = useState(appointment?.protocol_id ? "protocolo" : "procedimento");
  const [selectedDate, setSelectedDate] = useState(
    appointment?.start_time ? parseISO(appointment.start_time) : new Date()
  );
  const [selectedTime, setSelectedTime] = useState(
    appointment?.start_time ? format(parseISO(appointment.start_time), "HH:mm") : "09:00"
  );
  const [erro, setErro] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const [hours, minutes] = selectedTime.split(":").map(Number);
    const startTime = setMinutes(setHours(selectedDate, hours), minutes);
    startTime.setSeconds(0,0);
    const endTime = new Date(startTime.getTime() + (formData.duration_minutes || 60) * 60000);
    const bloqueio = conflitoBloqueio(bloqueios, startTime, formData.duration_minutes || 60, formData.professional_id);
    if (bloqueio) {
      setErro(`Horário indisponível (${rotuloHorario(bloqueio)}${bloqueio.motivo ? ` · ${bloqueio.motivo}` : ""}). Escolha outro horário.`);
      return;
    }
    setErro("");
    onSave({ ...formData, start_time: startTime.toISOString(), end_time: endTime.toISOString() });
  };

  const inputStyle = {
    background: T.pearl, border: `1px solid ${T.subtle}`,
    borderRadius: 16, color: T.onyx, fontFamily: "Inter",
    fontSize: 13, padding: "8px 12px", width: "100%",
  };
  const labelStyle = {
    fontFamily: "Inter", fontSize: 10, letterSpacing: "0.12em",
    textTransform: "uppercase", color: T.charcoal, display: "block", marginBottom: 6,
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!formData.email_opt_in} onChange={e=>setFormData({...formData,email_opt_in:e.target.checked})}/>Paciente autorizou aviso por e-mail ao reservar. Lembrete de 24 h depende da ativação das automações.</label>
<label className="block text-sm">Teleconsulta • link opcional de uma sala exclusiva do Google Meet<input className="block w-full bg-transparent border rounded-xl p-3" type="url" placeholder="https://meet.google.com/abc-defg-hij" value={formData.meeting_url||""} onChange={e=>setFormData({...formData,meeting_url:e.target.value.trim()})}/></label>{appointment?.email_opt_in&&<small className="block">Aviso da reserva • {appointment.receipt_state==="aceito"?"Aceito para envio":"Envio não confirmado"}</small>}{appointment?.reminder_state && <small role="status">Lembrete • {({aceito:"Aceito para envio",sem_email:"Confira o e-mail e reative",revisar:"Revisar envio",pendente:"Aguardando ativação da automação",inativo:"Desligado",processando:"Em processamento"})[appointment.reminder_state]}</small>}
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label style={labelStyle}>Paciente *</label>
          <Select value={formData.patient_id} onValueChange={v => {
            const p = patients.find(x => x.id === v);
            setFormData(prev => ({ ...prev, patient_id: v, meeting_url:"", email_opt_in:false, patient_name: p?.full_name || "" }));
          }}>
            <SelectTrigger style={{ ...inputStyle, height: 38 }}>
              <SelectValue placeholder="Selecione o paciente" />
            </SelectTrigger>
            <SelectContent>
              {patients.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <label style={labelStyle}>Procedimento / Protocolo *</label>
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {[{ id: "procedimento", label: "Procedimentos" }, { id: "protocolo", label: "Protocolos" }].map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTipoSelecao(opt.id);
                  setFormData(prev => ({ ...prev, procedure_id: "", protocol_id: "", procedure_name: "" }));
                }}
                style={{
                  flex: 1, padding: "8px 10px", cursor: "pointer", borderRadius: 18,
                  fontFamily: "Inter", fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
                  border: `1px solid ${tipoSelecao === opt.id ? T.gold : T.subtle}`,
                  background: tipoSelecao === opt.id ? T.gold : "transparent",
                  color: tipoSelecao === opt.id ? "#000" : T.charcoal,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Select value={
            tipoSelecao === "protocolo" ? (formData.protocol_id || "")
            : formData.procedure_name === "Consulta Online" ? "consulta_online"
            : formData.procedure_name === "Consulta Presencial" ? "consulta_presencial"
            : formData.procedure_id
          } onValueChange={v => {
            if (tipoSelecao === "protocolo") {
              const prot = protocols.find(x => x.id === v);
              setFormData(prev => ({
                ...prev,
                protocol_id: v,
                procedure_id: "",
                procedure_name: prot?.nome || "",
                price: prot?.valor_min || 0,
              }));
              return;
            }
            const proc = procedures.find(x => x.id === v);
            const isConsulta = v === "consulta_online" || v === "consulta_presencial";
            const consultaName = v === "consulta_online" ? "Consulta Online" : "Consulta Presencial";
            setFormData(prev => ({
              ...prev,
              protocol_id: "",
              procedure_id: isConsulta ? "" : v,
              procedure_name: isConsulta ? consultaName : (proc?.name || ""),
              duration_minutes: isConsulta ? 60 : (proc?.duration_minutes || 60),
              price: isConsulta ? 0 : (proc?.price || 0),
            }));
          }}>
            <SelectTrigger style={{ ...inputStyle, height: 38 }}>
              <SelectValue placeholder={tipoSelecao === "protocolo" ? "Selecione o protocolo" : "Selecione o procedimento"} />
            </SelectTrigger>
            <SelectContent className="max-h-[60vh]">
              {tipoSelecao === "protocolo" ? (
                protocols.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)
              ) : (
                <>
                  <SelectItem value="consulta_online">Consulta Online (60min)</SelectItem>
                  <SelectItem value="consulta_presencial">Consulta Presencial (60min)</SelectItem>
                  {procedures.length > 0 && (
                    <div style={{ height: 1, background: T.subtle, margin: "4px 0" }} />
                  )}
                  {procedures.map(p => <SelectItem key={p.id} value={p.id}>{p.name} ({p.duration_minutes}min)</SelectItem>)}
                </>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <label style={labelStyle}>Data *</label>
          <div style={{
            border: `1px solid ${T.border}`, borderRadius: 6, background: T.card,
            padding: "6px 4px", display: "flex", justifyContent: "center",
          }}>
            <Calendar mode="single" selected={selectedDate} onSelect={d => d && setSelectedDate(d)} locale={ptBR} />
          </div>
          <p style={{ fontFamily: "Inter", fontSize: 11, color: T.gold, marginTop: 6 }}>
            Data selecionada: {format(selectedDate, "dd/MM/yyyy")}
          </p>
        </div>
        <div>
          <label style={labelStyle}>Horário *</label>
          <Select value={selectedTime} onValueChange={setSelectedTime}>
            <SelectTrigger style={{ ...inputStyle, height: 38 }}><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-52">
              {timeSlots.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label style={labelStyle}>Profissional</label>
          <Select value={formData.professional_id} onValueChange={v => {
            const prof = professionals.find(x => x.id === v);
            setFormData(prev => ({ ...prev, professional_id: v, professional_name: prof?.name || "" }));
          }}>
            <SelectTrigger style={{ ...inputStyle, height: 38 }}>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {professionals.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label style={labelStyle}>Sala</label>
          <Select value={formData.room_id} onValueChange={v => setFormData(prev => ({ ...prev, room_id: v }))}>
            <SelectTrigger style={{ ...inputStyle, height: 38 }}>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {rooms.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label style={labelStyle}>Duração (min)</label>
          <input type="number" value={formData.duration_minutes}
            onChange={e => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) }))}
            style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Valor (R$)</label>
          <input type="number" value={formData.price}
            onChange={e => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) }))}
            style={inputStyle} />
        </div>
        <div className="col-span-2">
          <label style={labelStyle}>Observações</label>
          <textarea value={formData.notes}
            onChange={e => setFormData(prev => ({ ...prev, notes: e.target.value }))}
            rows={2} style={{ ...inputStyle, resize: "vertical" }} />
        </div>
      </div>
      {erro && (
        <p style={{ fontFamily: "Inter", fontSize: 12, color: "#E53935", margin: 0 }}>{erro}</p>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8 }}>
        <button type="button" onClick={onClose} style={{
          background: "none", border: `1px solid ${T.subtle}`, borderRadius: 16,
          fontFamily: "Inter", fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase",
          color: T.charcoal, padding: "10px 20px", cursor: "pointer",
        }}>Cancelar</button>
        <button type="submit" style={{
          background: T.gold, color: "#000", border: "none", borderRadius: 16,
          fontFamily: "Inter", fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase",
          padding: "10px 20px", cursor: "pointer",
        }}>
          {appointment?.id ? "Salvar Alterações" : "Confirmar Agendamento"}
        </button>
      </div>
    </form>
  );
};

// ── Day View ─────────────────────────────────────────────────
const DayView = ({ date, appointments, bloqueios = [], onClickAppointment, onClickSlot }) => {
  const isMobile = useIsMobile();
  const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i);
  const dayAppts = appointments
    .filter(a => a.start_time && isSameDay(parseISO(a.start_time), date))
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  return (
    <div style={{ display: "flex", overflowY: "auto", overflowX: "hidden", maxHeight: 600 }}>
      {/* Time axis */}
      <div style={{ width: isMobile ? 40 : 56, flexShrink: 0 }}>
        {hours.map(h => (
          <div key={h} style={{ height: HOUR_HEIGHT, display: "flex", alignItems: "flex-start", justifyContent: "flex-end", paddingRight: isMobile ? 6 : 12, paddingTop: 4 }}>
            <span style={{ fontFamily: "Inter", fontSize: 11, color: "#BCBCBC" }}>{h}:00</span>
          </div>
        ))}
      </div>
      {/* Grid */}
      <div style={{ flex: 1, position: "relative", borderLeft: `0.5px solid ${T.subtle}` }}>
        {hours.map(h => (
          <div key={h} onClick={() => onClickSlot(date, h)}
            style={{ height: HOUR_HEIGHT, borderBottom: `1px solid ${T.subtle}`, cursor: "pointer" }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(197,160,89,0.03)"}
            onMouseLeave={e => e.currentTarget.style.background = "transparent"}
          />
        ))}
        {bloqueiosDoDia(bloqueios, date).map(b => (
          <BloqueioOverlay key={b.id} bloqueio={b} horaInicioDia={DAY_START} horaFimDia={DAY_END} hourHeight={HOUR_HEIGHT} />
        ))}
        {dayAppts.map(appt => {
          const start = parseISO(appt.start_time);
          const top = ((start.getHours() - DAY_START) + start.getMinutes() / 60) * HOUR_HEIGHT;
          const height = Math.max(((appt.duration_minutes || 60) / 60) * HOUR_HEIGHT, 28);
          const cfg = statusDot[appt.status] || statusDot.scheduled;
          return (
            <div key={appt.id} onClick={e => { e.stopPropagation(); onClickAppointment(appt); }}
              style={{
                position: "absolute", left: 4, right: 4,
                top, height, borderRadius: 16, zIndex: 10,
                background: T.white, borderLeft: `3px solid ${cfg.dot}`,
                border: `1px solid ${T.subtle}`, borderLeftColor: cfg.dot,
                padding: "4px 8px", cursor: "pointer", overflow: "hidden",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              }}>
              <p style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 12, color: T.onyx, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {appt.patient_name}
              </p>
              {height > 40 && (
                <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.08em", textTransform: "uppercase", color: T.charcoal, margin: "2px 0 0" }}>
                  {appt.procedure_name}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Week View ─────────────────────────────────────────────────
const WeekView = ({ weekDays, appointments, bloqueios = [], onClickAppointment, onClickSlot, onPrevWeek, onNextWeek }) => {
  const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i);

  const sideBtnStyle = {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: "50%",
    background: "#FFFFFF",
    border: `1px solid ${T.subtle}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxShadow: "0 2px 12px rgba(0,0,0,0.18)",
    color: "#000000",
    padding: 0,
  };

  return (
    <div style={{ position: "relative" }}>
      {/* Side navigation buttons — fora do scroll para permanecerem fixos no mobile */}
      <button onClick={onPrevWeek} style={{ ...sideBtnStyle, left: 4 }} title="Semana anterior">
        <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1 }}>‹</span>
      </button>
      <button onClick={onNextWeek} style={{ ...sideBtnStyle, right: 4 }} title="Próxima semana">
        <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1 }}>›</span>
      </button>
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
      <div style={{ minWidth: 700 }}>
        {/* Header */}
        <div style={{ display: "grid", gridTemplateColumns: "56px repeat(7, 1fr)", borderBottom: `1px solid ${T.subtle}` }}>
          <div />
          {weekDays.map(day => (
            <div key={day.toISOString()} style={{
              padding: "12px 8px", textAlign: "center",
              borderLeft: `1px solid ${T.subtle}`,
              background: isToday(day) ? "rgba(197,160,89,0.05)" : "transparent",
            }}>
              <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", color: T.charcoal }}>
                {format(day, "EEE", { locale: ptBR })}
              </p>
              <p style={{
                fontFamily: "Inter",
                fontSize: isToday(day) ? 20 : 18, fontWeight: 300,
                color: isToday(day) ? T.gold : T.onyx, marginTop: 2,
              }}>
                {format(day, "d")}
              </p>
              <p style={{ fontFamily: "Inter", fontSize: 9, color: T.charcoal, marginTop: 1 }}>
                {format(day, "MMM", { locale: ptBR })}
              </p>
            </div>
          ))}
        </div>
        {/* Time grid */}
        <div style={{ display: "flex", overflow: "auto", maxHeight: 560 }}>
          <div style={{ width: 56, flexShrink: 0 }}>
            {hours.map(h => (
              <div key={h} style={{ height: HOUR_HEIGHT, display: "flex", alignItems: "flex-start", justifyContent: "flex-end", paddingRight: 10, paddingTop: 4 }}>
                <span style={{ fontFamily: "Inter", fontSize: 11, color: "#BCBCBC" }}>{h}:00</span>
              </div>
            ))}
          </div>
          {weekDays.map(day => {
            const dayAppts = appointments
              .filter(a => a.start_time && isSameDay(parseISO(a.start_time), day))
              .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
            return (
              <div key={day.toISOString()} style={{
                flex: 1, position: "relative",
                borderLeft: `0.5px solid ${T.subtle}`,
                background: isToday(day) ? "rgba(197,160,89,0.02)" : "transparent",
              }}>
                {hours.map(h => (
                  <div key={h} onClick={() => onClickSlot(day, h)}
                    style={{ height: HOUR_HEIGHT, borderBottom: `1px solid ${T.subtle}`, cursor: "pointer" }} />
                ))}
                {bloqueiosDoDia(bloqueios, day).map(b => (
                  <BloqueioOverlay key={b.id} bloqueio={b} horaInicioDia={DAY_START} horaFimDia={DAY_END} hourHeight={HOUR_HEIGHT} />
                ))}
                {dayAppts.map(appt => {
                  const start = parseISO(appt.start_time);
                  const top = ((start.getHours() - DAY_START) + start.getMinutes() / 60) * HOUR_HEIGHT;
                  const height = Math.max(((appt.duration_minutes || 60) / 60) * HOUR_HEIGHT, 24);
                  const cfg = statusDot[appt.status] || statusDot.scheduled;
                  return (
                    <div key={appt.id} onClick={e => { e.stopPropagation(); onClickAppointment(appt); }}
                      style={{
                        position: "absolute", left: 2, right: 2, top, height, zIndex: 10,
                        background: T.white, borderLeft: `2px solid ${cfg.dot}`,
                        border: `1px solid ${T.subtle}`, borderLeftColor: cfg.dot,
                        borderRadius: 16, padding: "3px 6px", cursor: "pointer",
                        overflow: "hidden",
                      }}>
                      <p style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 11, color: T.onyx, margin: 0 }}>
                        {appt.patient_name}
                      </p>
                      {height > 36 && (
                        <p style={{ fontFamily: "Inter", fontSize: 8, letterSpacing: "0.06em", textTransform: "uppercase", color: T.charcoal }}>
                          {appt.procedure_name}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </div>
  );
};

// ── Month View ────────────────────────────────────────────────
function nomeCurto(appt, diaAppts) {
  const nome = (appt.patient_name || "").trim();
  if (!nome) return "Paciente";
  const partes = nome.split(/\s+/);
  const primeiro = partes[0];
  const repetidos = diaAppts.filter((a) => (a.patient_name || "").trim().split(/\s+/)[0] === primeiro);
  if (repetidos.length < 2) return primeiro;
  const inicial = partes[1]?.[0];
  return inicial ? `${primeiro} ${inicial}.` : primeiro;
}

const MonthView = ({ currentDate, appointments, bloqueios = [], onClickAppointment, onClickSlot, onPrevMonth, onNextMonth }) => {
  const isMobile = useIsMobile();
  const [diaAberto, setDiaAberto] = useState(null);
  const visiveis = isMobile ? 2 : 3;
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });

  const sideBtnStyle = {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: "50%",
    background: "#FFFFFF",
    border: `1px solid ${T.subtle}`,
    display: isMobile ? "none" : "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxShadow: "0 2px 12px rgba(0,0,0,0.18)",
    color: "#000000",
    padding: 0,
  };

  return (
    <div style={{ position: "relative" }}>
      {/* Side navigation buttons — mês anterior / próximo mês */}
      <button onClick={onPrevMonth} style={{ ...sideBtnStyle, left: 4 }} title="Mês anterior">
        <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1 }}>‹</span>
      </button>
      <button onClick={onNextMonth} style={{ ...sideBtnStyle, right: 4 }} title="Próximo mês">
        <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1 }}>›</span>
      </button>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: `1px solid ${T.subtle}` }}>
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(d => (
          <div key={d} style={{ padding: isMobile ? "6px 0" : "10px 0", textAlign: "center", fontFamily: "Inter", fontSize: isMobile ? 8 : 9, letterSpacing: isMobile ? "0.06em" : "0.12em", textTransform: "uppercase", color: T.charcoal }}>
            {d}
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
        {calDays.map(day => {
          const dayAppts = appointments
            .filter(a => a.start_time && isSameDay(parseISO(a.start_time), day))
            .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
          const bloqueado = bloqueiosDoDia(bloqueios, day).length > 0;
          const isCurrentMonth = day.getMonth() === currentDate.getMonth();
          return (
            <div key={day.toISOString()} onClick={() => onClickSlot(day, 9)}
              style={{
                minHeight: isMobile ? 72 : 90, padding: isMobile ? 4 : 8, overflow: "hidden",
                borderBottom: `1px solid ${T.subtle}`, borderRight: `1px solid ${T.subtle}`,
                cursor: "pointer",
                background: isToday(day) ? "rgba(197,160,89,0.04)" : "transparent",
                opacity: isCurrentMonth ? 1 : 0.3,
              }}>
              <p style={{
                fontFamily: "Inter",
                fontSize: isMobile ? 11 : 12, fontWeight: isToday(day) ? 500 : 300,
                color: isToday(day) ? T.gold : T.onyx, marginBottom: 4,
              }}>
                {format(day, "d")}
              </p>
              {bloqueado && (
                <p style={{ fontFamily: "Inter", fontSize: 8, letterSpacing: "0.06em", textTransform: "uppercase", color: "#E53935", marginBottom: 2 }}>
                  Indisponível
                </p>
              )}
              {dayAppts.slice(0, visiveis).map(appt => {
                const cfg = statusDot[appt.status] || statusDot.scheduled;
                return (
                  <div key={appt.id} onClick={e => { e.stopPropagation(); onClickAppointment(appt); }}
                    style={{
                      display: "flex",
                      flexDirection: isMobile ? "column" : "row",
                      alignItems: isMobile ? "stretch" : "center",
                      gap: isMobile ? 1 : 4,
                      padding: isMobile ? "2px 3px" : "1px 0",
                      marginBottom: 3,
                      borderRadius: 3,
                      minWidth: 0,
                      background: isMobile ? "rgba(255,255,255,0.045)" : "transparent",
                      borderLeft: isMobile ? `2px solid ${cfg.dot}` : "none",
                      cursor: "pointer",
                    }}>
                    {isMobile ? (
                      <>
                        <span style={{ fontFamily: "Inter", fontSize: 8, fontWeight: 600, color: T.onyx, lineHeight: 1.1 }}>
                          {format(parseISO(appt.start_time), "HH:mm")}
                        </span>
                        <span style={{ fontFamily: "Inter", fontSize: 9, color: T.charcoal, lineHeight: 1.15, overflowWrap: "anywhere" }}>
                          {nomeCurto(appt, dayAppts)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span style={{ width: 4, height: 4, borderRadius: "50%", background: cfg.dot, flexShrink: 0 }} />
                        <span style={{ fontFamily: "Inter", fontSize: 9, color: T.charcoal, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {format(parseISO(appt.start_time), "HH:mm")} {nomeCurto(appt, dayAppts)}
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
              {dayAppts.length > visiveis && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setDiaAberto({ dia: day, itens: dayAppts }); }}
                  style={{
                    background: "transparent", border: "none", padding: 0,
                    fontFamily: "Inter", fontSize: isMobile ? 8 : 9, fontWeight: 500,
                    color: T.gold, cursor: "pointer", lineHeight: 1.15,
                    textAlign: "left", overflowWrap: "anywhere",
                  }}
                >
                  +{dayAppts.length - visiveis} agendamentos
                </button>
              )}
            </div>
          );
        })}
      </div>

      <DiaAgendamentosSheet
        dia={diaAberto?.dia || null}
        itens={diaAberto?.itens || []}
        onClose={() => setDiaAberto(null)}
        onClickAppointment={onClickAppointment}
      />
    </div>
  );
};

// ── List View — "The Exclusive Timeline" ─────────────────────
const ListView = ({ appointments, onClickAppointment, onDelete }) => {
  const isMobile = useIsMobile();
  const sorted = [...appointments].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  const grouped = sorted.reduce((acc, apt) => {
    if (!apt.start_time) return acc;
    const key = format(parseISO(apt.start_time), "yyyy-MM-dd");
    if (!acc[key]) acc[key] = [];
    acc[key].push(apt);
    return acc;
  }, {});

  if (Object.keys(grouped).length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "60px 0", color: T.charcoal }}>
        <CalendarIcon size={32} style={{ margin: "0 auto 16px", opacity: 0.2 }} />
        <p style={{ fontFamily: "Inter", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase" }}>
          Nenhuma consulta agendada
        </p>
      </div>
    );
  }

  return (
    <div style={{ overflowX: "hidden", paddingBottom: 8 }}>
      <div style={{ minWidth: isMobile ? 0 : 460 }}>
      {Object.entries(grouped).map(([dateKey, appts]) => (
        <div key={dateKey} style={{ marginBottom: 32 }}>
          {/* Date heading */}
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: isMobile ? 12 : 16 }}>
            <p style={{
              fontFamily: "Inter",
              fontSize: isToday(parseISO(dateKey)) ? (isMobile ? 14 : 16) : (isMobile ? 10 : 11),
              fontStyle: isToday(parseISO(dateKey)) ? "normal" : "normal",
              letterSpacing: isToday(parseISO(dateKey)) ? "0.02em" : "0.12em",
              textTransform: isToday(parseISO(dateKey)) ? "none" : "uppercase",
              color: isToday(parseISO(dateKey)) ? T.onyx : T.charcoal,
              fontWeight: 400,
            }}>
              {isToday(parseISO(dateKey)) ? "Hoje" : format(parseISO(dateKey), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>
            {isToday(parseISO(dateKey)) && (
              <span style={{
                fontFamily: "Inter", fontSize: 9, letterSpacing: "0.15em",
                textTransform: "uppercase", color: T.gold,
              }}>
                {format(parseISO(dateKey), "d 'de' MMMM", { locale: ptBR })}
              </span>
            )}
          </div>

          {/* Timeline */}
          <div style={{ display: "flex", gap: 0 }}>
            {/* Vertical line — apenas em telas maiores */}
            {!isMobile && (
              <div style={{ width: 56, flexShrink: 0, position: "relative" }}>
                <div style={{ position: "absolute", left: 28, top: 0, bottom: 0, width: "0.5px", background: T.subtle }} />
              </div>
            )}
            {/* Cards */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              {appts.map(appt => {
                const cfg = statusDot[appt.status] || statusDot.scheduled;
                return (
                  <div key={appt.id} style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
                    {/* Time to the left of the line */}
                    {!isMobile && (
                      <div style={{ width: 56, flexShrink: 0, textAlign: "right", paddingRight: 16, paddingTop: 14 }}>
                        <span style={{ fontFamily: "Inter", fontSize: 11, color: "#BCBCBC" }}>
                          {format(parseISO(appt.start_time), "HH:mm")}
                        </span>
                      </div>
                    )}
                    {/* "Invite" card */}
                    <div onClick={() => onClickAppointment(appt)}
                      style={{
                        flex: 1, background: T.white,
                        border: `1px solid ${T.subtle}`, borderRadius: 18,
                        padding: isMobile ? "12px 14px" : "16px 20px", cursor: "pointer",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.03)",
                        transition: "box-shadow 0.2s",
                        display: "flex", alignItems: isMobile ? "stretch" : "center",
                        flexDirection: isMobile ? "column" : "row", gap: isMobile ? 8 : 16,
                      }}
                      onMouseEnter={e => e.currentTarget.style.boxShadow = "0 8px 32px rgba(0,0,0,0.06)"}
                      onMouseLeave={e => e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.03)"}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {isMobile && (
                          <p style={{ fontFamily: "Inter", fontSize: 11, color: "#BCBCBC", margin: "0 0 4px" }}>
                            {format(parseISO(appt.start_time), "HH:mm")}
                          </p>
                        )}
                        <p style={{
                          fontFamily: "Inter",
                          fontWeight: 500,
                          fontSize: isMobile ? 15 : 18, color: T.onyx,
                          margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                        }}>
                          {appt.patient_name}
                        </p>
                        <p style={{
                          fontFamily: "Inter", fontSize: 10,
                          letterSpacing: "0.1em", textTransform: "uppercase",
                          color: T.charcoal, marginTop: 4,
                        }}>
                          {appt.procedure_name}{appt.professional_name ? ` — ${appt.professional_name}` : ""}
                        </p>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: isMobile ? 10 : 16, flexShrink: 0 }}>
                        {appt.duration_minutes && (
                          <span style={{ fontFamily: "Inter", fontSize: 10, color: T.charcoal }}>
                            {appt.duration_minutes}min
                          </span>
                        )}
                        {appt.price > 0 && (
                          <span style={{ fontFamily: "Inter", fontSize: 13, fontWeight: 500, color: T.onyx }}>
                            R$ {appt.price.toLocaleString("pt-BR")}
                          </span>
                        )}
                        {/* Status dot */}
                        <span style={{
                          width: 8, height: 8, borderRadius: "50%",
                          background: cfg.dot, flexShrink: 0,
                        }} title={cfg.label} />
                        {onDelete && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm("Tem certeza que deseja excluir este agendamento?")) onDelete(appt.id);
                            }}
                            title="Excluir agendamento"
                            style={{
                              background: "none",
                              border: `1px solid #E53935`,
                              borderRadius: 16,
                              color: "#E53935",
                              cursor: "pointer",
                              fontFamily: "Inter",
                              fontSize: 9,
                              letterSpacing: "0.12em",
                              textTransform: "uppercase",
                              padding: "5px 10px",
                            }}
                          >
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
};

// ── Appointment Detail ────────────────────────────────────────
const AppointmentDetail = ({ appointment, onClose, onStatusChange, onEdit, onDelete, canDelete = false, canOpenDossie = false }) => {
  const isMobile = useIsMobile();
  if (!appointment) return null;
  const cfg = statusDot[appointment.status] || statusDot.scheduled;

  return (
    <div className="healthivo-appointment-detail">
      <div style={{ display: "flex", alignItems: "flex-start", flexWrap: isMobile ? "wrap" : "nowrap", gap: 16, marginBottom: 24 }}>
        <div style={{ width: 44, height: 44, borderRadius: 16, background: T.pearl, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <User size={18} color={T.charcoal} />
        </div>
        <div style={{ flex: "1 1 160px", minWidth: 0, overflowWrap: "anywhere" }}>
          <p style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 20, color: T.onyx, margin: 0 }}>
            {appointment.patient_name}
          </p>
          <p style={{ fontFamily: "Inter", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.charcoal, marginTop: 4 }}>
            {appointment.procedure_name}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: cfg.dot }} />
            <span style={{ fontFamily: "Inter", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.charcoal }}>
              {cfg.label}
            </span>
          </div>
        </div>
        <div className="healthivo-appointment-actions">
          <button onClick={onEdit} style={{
            background: "none", border: `1px solid ${T.subtle}`, borderRadius: 16,
            fontFamily: "Inter", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
            color: T.charcoal, padding: "6px 14px", cursor: "pointer",
          }}>Editar</button>
          {canDelete && (
            <button onClick={() => { if (window.confirm("Tem certeza que deseja excluir este agendamento?")) onDelete(appointment.id); }} style={{
              background: "none", border: `1px solid #E53935`, borderRadius: 16,
              fontFamily: "Inter", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
              color: "#E53935", padding: "6px 14px", cursor: "pointer",
            }}>Excluir</button>
          )}
        </div>
      </div>

      {canOpenDossie && appointment.patient_id && <Link
        to={`/DossiePatient?patient_id=${encodeURIComponent(appointment.patient_id)}`}
        onClick={onClose}
        className="healthivo-neutral-button healthivo-dossie-link"
      ><ClipboardList size={18} aria-hidden="true"/> Abrir dossiê do paciente</Link>}

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0,1fr)" : "repeat(2,minmax(0,1fr))", gap: 10, marginBottom: 20 }}>
        {[
          { label: "Horário", value: appointment.start_time && format(parseISO(appointment.start_time), "dd/MM/yyyy HH:mm") },
          { label: "Duração", value: `${appointment.duration_minutes} min` },
          appointment.professional_name && { label: "Profissional", value: appointment.professional_name },
          appointment.price > 0 && { label: "Valor", value: `R$ ${appointment.price?.toLocaleString("pt-BR")}`, gold: true },
        ].filter(Boolean).map(item => (
          <div key={item.label} className="healthivo-surface healthivo-appointment-field" style={{
            padding: "12px 14px",
            borderBottom: item.gold ? `2px solid ${T.gold}` : `1px solid ${T.subtle}`,
          }}>
            <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", color: T.charcoal, marginBottom: 6 }}>
              {item.label}
            </p>
            <p style={{ fontFamily: "Inter", fontSize: 13, fontWeight: 500, color: item.gold ? T.gold : T.onyx }}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {appointment.notes && (
        <div className="healthivo-surface healthivo-appointment-field" style={{padding:"12px 14px",marginBottom:20}}>
          <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", color: T.charcoal, marginBottom: 6 }}>Observações</p>
          <p style={{ fontFamily: "Inter", fontSize: 12, color: T.onyx }}>{appointment.notes}</p>
        </div>
      )}

      <div>
        <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.15em", textTransform: "uppercase", color: T.charcoal, marginBottom: 10 }}>
          Atualizar Status
        </p>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0,1fr))" : "repeat(3, minmax(0,1fr))", gap: 6 }}>
          {["confirmed", "in_progress", "completed", "no_show", "cancelled"].map(status => {
            const s = statusDot[status];
            const isActive = appointment.status === status;
            return (
              <button key={status} onClick={() => onStatusChange(appointment.id, status)}
                style={{
                  background: isActive ? T.gold : T.pearl,
                  color: isActive ? "#000" : T.charcoal,
                  border: `1px solid ${isActive ? T.gold : T.subtle}`,
                  borderRadius: 16, padding: "8px 4px", cursor: "pointer",
                  fontFamily: "Inter", fontSize: 9,
                  letterSpacing: "0.1em", textTransform: "uppercase",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────
export default function Agenda() {
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { user, hasAction, hasMenu } = usePermissions();
  const podeExcluir = hasAction("excluir");
  const [erroTela, setErroTela] = useState("");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("week");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [wait,setWait]=useState(null); React.useEffect(()=>{if(!isFormOpen)setWait(null)},[isFormOpen]); const [prefilledTime, setPrefilledTime] = useState(null);
  const [isBloqueiosOpen, setIsBloqueiosOpen] = useState(false);

  // Sincronização ao vivo entre todos os logins (Edgard, Dra. Paloma, Amanda...)
  useAgendaRealtime(queryClient);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  // Período consultado — sem limite fixo de registros
  const periodo = useMemo(() => {
    if (viewMode === "day") {
      return { start: startOfDay(currentDate).toISOString(), end: endOfDay(currentDate).toISOString(), maxPaginas: 1 };
    }
    if (viewMode === "week") {
      return { start: weekStart.toISOString(), end: weekEnd.toISOString(), maxPaginas: 1 };
    }
    if (viewMode === "month") {
      const inicio = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
      const fim = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
      return { start: inicio.toISOString(), end: fim.toISOString(), maxPaginas: 1 };
    }
    const referencia = new Date();
    return {
      start: startOfMonth(subMonths(referencia, 12)).toISOString(),
      end: endOfMonth(addMonths(referencia, 12)).toISOString(),
      maxPaginas: 20,
    };
  }, [viewMode, currentDate, weekStart, weekEnd]);

  const {
    data: appointments = [], isLoading, isError, error, refetch,
  } = useQuery({
    queryKey: ["appointments", user?.id, viewMode, periodo.start, periodo.end],
    queryFn: () => agendaListPeriodo(periodo),
    enabled: !!user,
    refetchInterval: 20000,
  });

  const { data: hojeAppts = [] } = useQuery({
    queryKey: ["agenda-hoje", user?.id],
    queryFn: () => agendaList({
      start: startOfDay(new Date()).toISOString(),
      end: endOfDay(new Date()).toISOString(),
      limit: 200,
    }).then((r) => r.items || []),
    enabled: !!user,
    refetchInterval: 20000,
  });

  const { data: patients = [] } = useQuery({ queryKey: ["patients"], queryFn: () => base44.entities.Patient.list("-created_date", 1000) });
  const { data: procedures = [] } = useQuery({ queryKey: ["procedures"], queryFn: () => base44.entities.Procedure.list() });
  const { data: protocols = [] } = useQuery({ queryKey: ["protocolos-premium-all"], queryFn: () => base44.entities.ProtocoloPremium.list("-created_date", 200) });
  const { data: professionals = [] } = useQuery({ queryKey: ["professionals"], queryFn: () => base44.entities.Professional.list() });
  const { data: rooms = [] } = useQuery({ queryKey: ["rooms"], queryFn: () => base44.entities.Room.list() });
  const { data: bloqueios = [] } = useQuery({
    queryKey: ["bloqueios-agenda", user?.id],
    queryFn: () => bloqueiosList({ start: periodo.start, end: periodo.end }).then((r) => r.items || []),
    enabled: !!user,
    refetchInterval: 20000,
  });

  const recarregarAgenda = () => {
    queryClient.invalidateQueries({ queryKey: ["appointments"] });
    queryClient.invalidateQueries({ queryKey: ["agenda-hoje"] });
  };

  const criarBloqueio = useMutation({
    mutationFn: (data) => bloqueioCreate(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["bloqueios-agenda"] }); setIsBloqueiosOpen(false); },
    onError: (e) => setErroTela(e.message),
  });
  const removerBloqueio = useMutation({
    mutationFn: (id) => bloqueioDelete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bloqueios-agenda"] }),
    onError: (e) => setErroTela(e.message),
  });

  const createMutation = useMutation({
    mutationFn: (data) => agendaCreate(data),
    onSuccess: () => {
      recarregarAgenda();
      setIsFormOpen(false);
      setEditingAppointment(null);
      setErroTela("");
    },
    onError: (e) => setErroTela(e.message || "Não foi possível salvar o agendamento."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => agendaUpdate(id, data),
    onSuccess: () => {
      recarregarAgenda();
      setIsFormOpen(false);
      setEditingAppointment(null);
      setSelectedAppointment(null);
      setErroTela("");
    },
    onError: (e) => setErroTela(e.message || "Não foi possível salvar o agendamento."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => agendaDelete(id),
    onSuccess: () => { recarregarAgenda(); setSelectedAppointment(null); },
    onError: (e) => setErroTela(e.message || "Não foi possível excluir o agendamento."),
  });

  const registrarTratamentoIndicado = async (data) => {
    if (!data.patient_id || !data.procedure_name) return;
    const origem = data.protocol_id
      ? protocols.find(p => p.id === data.protocol_id)
      : procedures.find(p => p.id === data.procedure_id);
    const categoria = CATEGORIAS_TRATAMENTO.includes(origem?.categoria) ? origem.categoria : "avulso";
    await base44.entities.PatientTreatment.create({
      patient_id: data.patient_id,
      patient_name: data.patient_name,
      protocolo_id: data.protocol_id || data.procedure_id || "",
      protocolo_nome: data.procedure_name,
      categoria,
      tipo: data.protocol_id ? "protocolo" : "avulso",
      status: "indicado",
      data_indicacao: format(parseISO(data.start_time), "yyyy-MM-dd"),
      valor: data.price || 0,
      profissional_id: data.professional_id || "",
      profissional_nome: data.professional_name || "",
    }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
  };

  const handleSave = (data) => {
    if (editingAppointment) {
      updateMutation.mutate({ id: editingAppointment.id, data });
      return;
    }
    const {waiting_id,...payload}=data;createMutation.mutate(payload,{onSuccess:async()=>{registrarTratamentoIndicado(payload);if(wait?.waiting_id&&wait.patient_id===data.patient_id)try{await base44.entities.WaitingList.update(wait.waiting_id,{status:"scheduled"})}catch{setErroTela("Agendado. Revise a lista de espera.")}}});
  };

  const handleClickSlot = (date, hour) => {
    setEditingAppointment(null);
    setPrefilledTime(setHours(date, hour));
    setIsFormOpen(true);
  };

  const handleNav = (dir) => {
    if (viewMode === "day") setCurrentDate(d => addDays(d, dir));
    else if (viewMode === "week") setCurrentDate(d => dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1));
    else setCurrentDate(d => dir === 1 ? addMonths(d, 1) : subMonths(d, 1));
  };

  const todayAppts = hojeAppts;
  const todayRevenue = todayAppts.filter(a=>!["canceled","cancelled"].includes(a.status)).reduce((sum,a)=>sum+Number(a.price||0),0);

  const getViewTitle = () => {
    if (viewMode === "day") return format(currentDate, "d 'de' MMMM 'de' yyyy", { locale: ptBR });
    if (viewMode === "week") return `${format(weekStart, "d 'de' MMMM", { locale: ptBR })} — ${format(weekEnd, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}`;
    if (viewMode === "month") return format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
    return "Todos os agendamentos";
  };

  const views = [
    { id: "day", icon: <Clock size={14} />, label: "Dia" },
    { id: "week", icon: <Grid3X3 size={14} />, label: "Semana" },
    { id: "month", icon: <LayoutGrid size={14} />, label: "Mês" },
    { id: "list", icon: <List size={14} />, label: "Lista" },
  ];

  return (
    <div className="svAgenda" style={{ fontFamily: "Inter, sans-serif", maxWidth: 1400, position: "relative", minHeight: "80vh" }}>
      <FirstConsultationInbox/>
<section className="svWeek svPlate"><div><b>{format(currentDate,"MMMM yyyy",{locale:ptBR})}</b><button onClick={()=>{setViewMode("day");setCurrentDate(new Date())}}>Hoje</button></div>
<div key={String(weekStart)} className="svDays">{weekDays.map(d=><button key={String(d)} aria-label={format(d,"EEEE, d 'de' MMMM",{locale:ptBR})} aria-pressed={format(d,'yyyyMMdd')===format(currentDate,'yyyyMMdd')} data-today={isToday(d)} onClick={()=>{setCurrentDate(d);setViewMode("day")}}><small>{format(d,'EEE',{locale:ptBR}).replace('.','')}</small><strong>{format(d,'dd')}</strong></button>)}</div>
</section>
<details className="svWait"><summary>Lista de espera e avisos</summary><p>Google Agenda e lembretes automáticos suspensos. Confirme os horários manualmente.</p><Espera patients={patients} agenda={appointments} day={currentDate} blocks={d=>!!conflitoBloqueio(bloqueios,d,60,"")} pick={data=>{setEditingAppointment(null);setPrefilledTime(null);setWait(data);setIsFormOpen(true)}}/></details>

      {/* ── Header ───────────────────────────────────────── */}
      <div style={{ marginBottom: isMobile ? 20 : 32, display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontFamily: "Inter", fontSize: isMobile ? 24 : 32, fontWeight: 600, letterSpacing: "-0.02em", color: T.onyx, margin: 0 }}>
            Agenda Clínica
          </h1>
          <p style={{ fontFamily: "Inter", fontSize: isMobile ? 10 : 11, letterSpacing: "0.08em", textTransform: "uppercase", color: T.charcoal, marginTop: 6 }}>
            {getViewTitle()}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", width: isMobile ? "100%" : "auto" }}>
          {/* View toggle */}
          <div style={{ display: "flex", border: `1px solid ${T.subtle}`, borderRadius: 8, overflow: "hidden", width: isMobile ? "100%" : "auto" }}>
            {views.map(v => (
              <button aria-pressed={viewMode===v.id} key={v.id} onClick={() => setViewMode(v.id)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  flex: isMobile ? 1 : undefined,
                  padding: isMobile ? "8px 4px" : "7px 14px", background: viewMode === v.id ? T.gold : "transparent",
                  color: viewMode === v.id ? "#000" : T.charcoal,
                  border: "none", cursor: "pointer",
                  fontFamily: "Inter", fontSize: 9, letterSpacing: "0.06em", textTransform: "uppercase",
                  borderRight: `1px solid ${T.subtle}`,
                }}>
                {v.icon} <span>{v.label}</span>
              </button>
            ))}
          </div>
          {/* Indisponibilidade */}
          <button
            onClick={() => setIsBloqueiosOpen(true)}
            style={{
              border: `1px solid ${T.subtle}`, background: "transparent", borderRadius: 8,
              padding: "7px 14px", cursor: "pointer", fontFamily: "Inter", fontSize: 9,
              letterSpacing: "0.1em", textTransform: "uppercase", color: T.onyx,
              width: isMobile ? "100%" : "auto",
            }}
          >
            Indisponível
          </button>
          {/* Navigation */}
          {viewMode !== "list" && (
            <div style={{ display: "flex", gap: 6, width: isMobile ? "100%" : "auto" }}>
              <button onClick={() => handleNav(-1)} style={{ border: `1px solid ${T.subtle}`, background: "transparent", borderRadius: 16, padding: "7px 10px", cursor: "pointer", color: T.onyx }}>
                <ChevronLeft size={14} />
              </button>
              <button onClick={() => setCurrentDate(new Date())} style={{
                border: `1px solid ${T.subtle}`, background: "transparent", borderRadius: 16,
                padding: "7px 16px", cursor: "pointer", fontFamily: "Inter", fontSize: 9,
                letterSpacing: "0.1em", textTransform: "uppercase", color: T.onyx,
              }}>Hoje</button>
              <button onClick={() => handleNav(1)} style={{ border: `1px solid ${T.subtle}`, background: "transparent", borderRadius: 16, padding: "7px 10px", cursor: "pointer", color: T.onyx }}>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {isError && (
        <div style={{
          display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
          background: "rgba(229,57,53,0.08)", border: "1px solid rgba(229,57,53,0.35)",
          borderRadius: 18, padding: "12px 14px", marginBottom: 16,
        }}>
          <p style={{ fontFamily: "Inter", fontSize: 12, color: "#E53935", margin: 0, flex: 1, minWidth: 180 }}>
            {error?.message || "Não foi possível carregar a agenda."}
          </p>
          <button
            onClick={() => refetch()}
            style={{
              background: "transparent", border: "1px solid #E53935", borderRadius: 16,
              color: "#E53935", cursor: "pointer", padding: "6px 14px",
              fontFamily: "Inter", fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {erroTela && (
        <div style={{
          display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
          background: "rgba(229,57,53,0.08)", border: "1px solid rgba(229,57,53,0.35)",
          borderRadius: 18, padding: "12px 14px", marginBottom: 16,
        }}>
          <p style={{ fontFamily: "Inter", fontSize: 12, color: "#E53935", margin: 0, flex: 1, minWidth: 180 }}>
            {erroTela}
          </p>
          <button
            onClick={() => setErroTela("")}
            style={{
              background: "transparent", border: "1px solid #E53935", borderRadius: 16,
              color: "#E53935", cursor: "pointer", padding: "6px 14px",
              fontFamily: "Inter", fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
            }}
          >
            Fechar
          </button>
        </div>
      )}

      {isLoading && (
        <p style={{ fontFamily: "Inter", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.charcoal, marginBottom: 12 }}>
          Carregando agenda...
        </p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Consultas Hoje", value: todayAppts.length },
          { label: "Confirmadas", value: todayAppts.filter(a => a.status === "confirmed").length },
          { label: "Em Andamento", value: todayAppts.filter(a => a.status === "in_progress").length },
          { label: "Valor agendado", value: `R$ ${todayRevenue.toLocaleString("pt-BR")}`, gold: true },
        ].filter(stat=>!stat.gold||hasAction("ver_financeiro")).map(stat => (
          <div className="svPlate svMetric" key={stat.label} style={{
            background: T.white, border: `1px solid ${T.subtle}`,
            borderBottom: stat.gold ? `2px solid ${T.gold}` : `1px solid ${T.subtle}`,
            borderRadius: 18, padding: isMobile ? "12px 14px" : "16px 20px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.03)",
          }}>
            <p style={{ fontFamily: "Inter", fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", color: "#999", marginBottom: 8 }}>
              {stat.label}
            </p>
            <p style={{ fontFamily: "Inter", fontSize: isMobile ? 18 : 22, fontWeight: 300, color: stat.gold ? T.gold : T.onyx }}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* ── Mês de referência do calendário ───────────── */}
      {viewMode !== "list" && (
        <div style={{
          display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap",
          marginBottom: 8, padding: isMobile ? "0 2px" : "0 4px",
        }}>
          <p style={{
            fontFamily: "Inter", fontSize: isMobile ? 11 : 12, fontWeight: 600,
            letterSpacing: "0.12em", textTransform: "uppercase", color: T.gold, margin: 0,
          }}>
            {format(currentDate, "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
          {viewMode === "week" && (
            <p style={{ fontFamily: "Inter", fontSize: 10, letterSpacing: "0.06em", color: T.charcoal, margin: 0 }}>
              {format(weekStart, "d MMM", { locale: ptBR })} — {format(weekEnd, "d MMM yyyy", { locale: ptBR })}
            </p>
          )}
        </div>
      )}

      {/* ── Calendar ──────────────────────────────────── */}
      <div className="svCalendar svPlate" key={viewMode+String(currentDate)} style={{ background: T.white, border: `1px solid ${T.subtle}`, borderRadius: 18, overflowX: isMobile ? "hidden" : "auto", overflowY: "hidden", WebkitOverflowScrolling: "touch", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
        {viewMode === "day" && <DayView date={currentDate} appointments={appointments} bloqueios={bloqueios} onClickAppointment={setSelectedAppointment} onClickSlot={handleClickSlot} />}
        {viewMode === "week" && (isMobile
          ? <SemanaMobile weekDays={weekDays} appointments={appointments} bloqueios={bloqueios} onClickAppointment={setSelectedAppointment} onClickSlot={handleClickSlot} />
          : <WeekView weekDays={weekDays} appointments={appointments} bloqueios={bloqueios} onClickAppointment={setSelectedAppointment} onClickSlot={handleClickSlot} onPrevWeek={() => handleNav(-1)} onNextWeek={() => handleNav(1)} />)}
        {viewMode === "month" && <MonthView currentDate={currentDate} appointments={appointments} bloqueios={bloqueios} onClickAppointment={setSelectedAppointment} onClickSlot={handleClickSlot} onPrevMonth={() => handleNav(-1)} onNextMonth={() => handleNav(1)} />}
        {viewMode === "list" && <div style={{ padding: isMobile ? "16px 12px" : "28px 32px" }}><ListView appointments={appointments} onClickAppointment={setSelectedAppointment} onDelete={podeExcluir ? (id) => deleteMutation.mutate(id) : undefined} /></div>}
      </div>

      {/* ── FAB: Novo Agendamento ─────────────────────── */}
      <button
        onClick={() => { setEditingAppointment(null); setPrefilledTime(null); setIsFormOpen(true); }}
        style={{
          position: "fixed", bottom: 24, right: 24,
          width: 26, height: 26,
          background: T.gold, color: "#000",
          border: "none", borderRadius: 18,
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
          zIndex: 100,
        }}
        title="Novo Agendamento"
      >
        <span style={{ fontSize: 18, fontWeight: 400, color: "#000", lineHeight: 1, fontFamily: "Inter, sans-serif" }}>+</span>
      </button>

      {/* ── Form Dialog ──────────────────────────────── */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="w-[calc(100vw-16px)] sm:w-full" style={{ maxWidth: 520, maxHeight: "90vh", overflow: "hidden", display: "flex", flexDirection: "column" }}>
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Inter", fontSize: 22, fontWeight: 600, color: T.onyx }}>
              {editingAppointment ? "Editar Consulta" : "Nova Consulta"}
            </DialogTitle>
          </DialogHeader>
          <AppointmentForm
            appointment={editingAppointment || wait || (prefilledTime ? { start_time: prefilledTime.toISOString() } : null)}
            patients={patients} procedures={procedures} protocols={protocols}
            professionals={professionals} rooms={rooms} bloqueios={bloqueios}
            onSave={handleSave}
            onClose={() => { setIsFormOpen(false); setEditingAppointment(null); setPrefilledTime(null); }}
          />
        </DialogContent>
      </Dialog>

      {/* ── Detail Dialog ─────────────────────────────── */}
      <Dialog open={!!selectedAppointment} onOpenChange={() => setSelectedAppointment(null)}>
        <DialogContent
          className="healthivo-appointment-dialog w-[calc(100vw-20px)] sm:w-full"
          style={{ maxWidth: 480, maxHeight: "90vh", overflowY: "auto", overflowX: "hidden", WebkitOverflowScrolling: "touch" }}
        >
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Inter", fontSize: 22, fontWeight: 600, color: T.onyx }}>
              Detalhes da Consulta
            </DialogTitle>
            <DialogDescription className="sr-only">Horário, paciente, profissional e situação do atendimento.</DialogDescription>
          </DialogHeader>
          <AppointmentDetail
            appointment={selectedAppointment}
            onClose={() => setSelectedAppointment(null)}
            onStatusChange={(id, status) => {
              const apt = appointments.find(a => a.id === id);
              updateMutation.mutate({ id, data: { ...apt, status } });
            }}
            onEdit={() => {
              setEditingAppointment(selectedAppointment);
              setSelectedAppointment(null);
              setIsFormOpen(true);
            }}
            onDelete={(id) => deleteMutation.mutate(id)}
            canDelete={podeExcluir}
            canOpenDossie={hasMenu("DossiePatient") && hasAction("ver_anamnese")}
          />
        </DialogContent>
      </Dialog>

      {/* ── Indisponibilidade ─────────────────────────── */}
      <BloqueiosModal
        open={isBloqueiosOpen}
        onOpenChange={setIsBloqueiosOpen}
        bloqueios={bloqueios}
        professionals={professionals}
        onSave={(data) => criarBloqueio.mutate(data)}
        onDelete={(id) => removerBloqueio.mutate(id)}
      />
    </div>
  );
}