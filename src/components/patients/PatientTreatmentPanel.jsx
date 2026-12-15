import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, CheckCircle, Clock, XCircle, Calendar, DollarSign, Pencil } from "lucide-react";
import ProdutosUtilizados from "@/components/estoque/ProdutosUtilizados";
import TreatmentIndicarForm from "@/components/patients/TreatmentIndicarForm";
import TreatmentEditarForm from "@/components/patients/TreatmentEditarForm";
import { usePermissions } from "@/lib/PermissionsContext";

export default function PatientTreatmentPanel({ patientId, patientName }) {
  const { user, hasAction } = usePermissions();
  const podeRegistrarConsumo = user?.role === "admin" || hasAction("assinar");
  const podeCorrigirConsumo = user?.role === "admin";
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const queryClient = useQueryClient();

  const { data: tratamentos } = useQuery({
    queryKey: ["patient-treatments", patientId],
    queryFn: () => base44.entities.PatientTreatment.filter({ patient_id: patientId }),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: async ({ records, pagamento }) => {
      const criados = await base44.entities.PatientTreatment.bulkCreate(records);

      // Lança o financeiro da venda: aparece no dossiê, no DRE e no dashboard
      const total = Number(pagamento?.valor_total) || 0;
      if (total > 0) {
        const pesos = records.map((r) => Number(r.valor) || 0);
        const somaPesos = pesos.reduce((a, b) => a + b, 0);
        const ratear = (valor) => Math.round((Number(valor) || 0) * 100) / 100;
        const docs = records.map((r, i) => {
          const share = somaPesos > 0 ? pesos[i] / somaPesos : 1 / records.length;
          return {
            patient_id: patientId,
            patient_name: patientName,
            procedimento: r.protocolo_nome,
            valor_total: ratear(total * share),
            entrada: ratear((Number(pagamento.entrada) || 0) * share),
            num_parcelas: Number(pagamento.num_parcelas) || 1,
            forma_pagamento: pagamento.forma_pagamento,
            taxa_juros_pct: pagamento.taxa_juros_pct || 0,
            absorver_juros: pagamento.absorver_juros !== false,
            valor_juros: ratear((Number(pagamento.valor_juros) || 0) * share),
            valor_liquido: ratear((Number(pagamento.valor_liquido) || 0) * share),
            status_financeiro: pagamento.status_financeiro,
            data_vencimento: pagamento.data_vencimento,
            data_pagamento: pagamento.data_pagamento || "",
            observacoes: pagamento.observacoes || "",
            comprovantes: [],
          };
        });
        await base44.entities.DossieFinanceiro.bulkCreate(docs);
      }

      return criados;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
      queryClient.invalidateQueries({ queryKey: ["dossie-financeiro"] });
      queryClient.invalidateQueries({ queryKey: ["dossie-financeiro-dre"] });
      queryClient.invalidateQueries({ queryKey: ["dossie-financeiro-receber"] });
      setDialogOpen(false);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.PatientTreatment.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
    },
  });

  const editarMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PatientTreatment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
      setEditando(null);
    },
  });

  const formatCurrency = (val) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);

  const getStatusIcon = (status) => {
    switch (status) {
      case "indicado":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "agendado":
        return <Calendar className="w-4 h-4 text-blue-500" />;
      case "realizado":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "cancelado":
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "indicado":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "agendado":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "realizado":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "cancelado":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      default:
        return "bg-gray-500/20 text-gray-400";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-serif" style={{ color: "#F0F4FA" }}>Tratamentos e Protocolos</h3>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="gap-2"
              style={{ backgroundColor: "#C5A059", color: "#111620" }}
            >
              <Plus className="w-4 h-4" /> Indicar Tratamento
            </Button>
          </DialogTrigger>
          <DialogContent
            className="max-w-2xl w-[95vw] max-h-[92vh] flex flex-col gap-3 p-5 overflow-hidden"
            style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
          >
            <DialogHeader className="shrink-0">
              <DialogTitle style={{ color: "#F0F4FA" }}>Indicar Novo Tratamento</DialogTitle>
            </DialogHeader>
            <TreatmentIndicarForm
              patientId={patientId}
              patientName={patientName}
              onSubmit={(payload) => createMutation.mutate(payload)}
              onCancel={() => setDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>

        <Dialog open={!!editando} onOpenChange={(v) => { if (!v) setEditando(null); }}>
          <DialogContent
            className="max-w-xl w-[95vw] max-h-[92vh] flex flex-col gap-3 p-5 overflow-hidden"
            style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
          >
            <DialogHeader className="shrink-0">
              <DialogTitle style={{ color: "#F0F4FA" }}>Editar Tratamento</DialogTitle>
            </DialogHeader>
            {editando && (
              <TreatmentEditarForm
                key={editando.id}
                tratamento={editando}
                saving={editarMutation.isPending}
                onSubmit={(data) => editarMutation.mutate({ id: editando.id, data })}
                onCancel={() => setEditando(null)}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>

      {tratamentos?.length === 0 ? (
        <p className="text-sm" style={{ color: "#8A95AA" }}>Nenhum tratamento indicado para este paciente.</p>
      ) : (
        <div className="grid gap-3">
          {tratamentos?.map((tratamento) => (
            <Card key={tratamento.id} className="border" style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className={getStatusColor(tratamento.status)}>
                        {getStatusIcon(tratamento.status)}
                        <span className="ml-1 capitalize">{tratamento.status}</span>
                      </Badge>
                      <Badge variant="outline" style={{ borderColor: "#252D3E", color: "#8A95AA" }}>
                        {tratamento.tipo === "protocolo" ? "Protocolo" : "Avulso"}
                      </Badge>
                    </div>
                    <h4 className="font-semibold mb-1" style={{ color: "#F0F4FA" }}>{tratamento.protocolo_nome}</h4>
                    <p className="text-sm mb-2" style={{ color: "#C8D0DF" }}>
                      {tratamento.regioes_tratadas?.length > 0 && (
                        <span>Regiões: {tratamento.regioes_tratadas.join(", ")} | </span>
                      )}
                      {tratamento.data_indicacao && (
                        <span>Indicado em: {new Date(tratamento.data_indicacao).toLocaleDateString("pt-BR")}</span>
                      )}
                    </p>
                    {tratamento.valor && (
                      <p className="text-sm font-medium" style={{ color: "#C5A059" }}>
                        <DollarSign className="w-3 h-3 inline" />
                        {formatCurrency(tratamento.valor)}
                      </p>
                    )}
                    <ProdutosUtilizados
                      treatment={tratamento}
                      patient={{ id: patientId, full_name: patientName }}
                      onRefresh={() => queryClient.invalidateQueries({ queryKey: ["patient-treatments"] })}
                      podeRegistrar={podeRegistrarConsumo && tratamento.status === "realizado"}
                      podeCorrigir={podeCorrigirConsumo}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditando(tratamento)}
                      style={{ borderColor: "#252D3E", color: "#C5A059" }}
                    >
                      <Pencil className="w-3 h-3 mr-1" /> Editar
                    </Button>
                    {tratamento.status === "indicado" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatusMutation.mutate({ id: tratamento.id, status: "agendado" })}
                          style={{ borderColor: "#252D3E", color: "#E8EDF5" }}
                        >
                          Agendar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatusMutation.mutate({ id: tratamento.id, status: "cancelado" })}
                          style={{ borderColor: "#252D3E", color: "#F87171" }}
                        >
                          Cancelar
                        </Button>
                      </>
                    )}
                    {tratamento.status === "agendado" && (
                      <Button
                        size="sm"
                        onClick={() => updateStatusMutation.mutate({ id: tratamento.id, status: "realizado" })}
                        style={{ backgroundColor: "#10B981", color: "#fff" }}
                      >
                        Concluir
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}