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
import { Plus, CheckCircle, Clock, XCircle, Calendar, DollarSign } from "lucide-react";
import ProdutosUtilizados from "@/components/estoque/ProdutosUtilizados";
import TreatmentIndicarForm from "@/components/patients/TreatmentIndicarForm";
import { usePermissions } from "@/lib/PermissionsContext";

export default function PatientTreatmentPanel({ patientId, patientName }) {
  const { user, hasAction } = usePermissions();
  const podeRegistrarConsumo = user?.role === "admin" || hasAction("assinar");
  const podeCorrigirConsumo = user?.role === "admin";
  const [dialogOpen, setDialogOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: tratamentos } = useQuery({
    queryKey: ["patient-treatments", patientId],
    queryFn: () => base44.entities.PatientTreatment.filter({ patient_id: patientId }),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: (records) => base44.entities.PatientTreatment.bulkCreate(records),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
      setDialogOpen(false);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.PatientTreatment.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-treatments"] });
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
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}>
            <DialogHeader>
              <DialogTitle style={{ color: "#F0F4FA" }}>Indicar Novo Tratamento</DialogTitle>
            </DialogHeader>
            <TreatmentIndicarForm
              patientId={patientId}
              patientName={patientName}
              onSubmit={(records) => createMutation.mutate(records)}
              onCancel={() => setDialogOpen(false)}
            />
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
                  <div className="flex gap-2">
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