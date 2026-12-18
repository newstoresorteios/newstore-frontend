// Números atribuídos a um cliente em um sorteio + remoção (Cadastro de Clientes).
//
// Lista os números do cliente no sorteio informado e permite remover um deles
// (motivo obrigatório + confirmação). O backend devolve o número à grade, estorna
// o saldo quando o número gerou crédito (cortesia só libera) e registra quem,
// quando e por quê.
import * as React from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, Divider, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import { apiJoin, authHeaders } from "../../lib/api";

const pad2 = (n) => String(n).padStart(2, "0");
const brl = (cents) =>
  (Number(cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("pt-BR");
};

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(apiJoin(path), {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    credentials: "include",
    cache: "no-store",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const err = new Error(payload?.message || payload?.error || `Erro ${res.status}`);
    err.code = payload?.error;
    throw err;
  }
  return payload || {};
}

export default function UserDrawNumbers({ userId, drawId, refreshToken = 0, onRemoved, notify }) {
  const validIds = Number.isInteger(Number(userId)) && Number(userId) > 0 &&
    Number.isInteger(Number(drawId)) && Number(drawId) > 0;

  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [target, setTarget] = React.useState(null); // número em confirmação
  const [reason, setReason] = React.useState("");
  const [removing, setRemoving] = React.useState(false);
  const [dialogError, setDialogError] = React.useState("");

  const load = React.useCallback(async () => {
    if (!validIds) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const out = await request(`/admin/users/${Number(userId)}/numbers?draw_id=${Number(drawId)}`);
      setData(out);
      setError("");
    } catch (e) {
      setData(null);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [validIds, userId, drawId]);

  React.useEffect(() => {
    load();
  }, [load, refreshToken]);

  const open = String(data?.draw?.status || "").toLowerCase() === "open";

  const closeDialog = () => {
    if (removing) return;
    setTarget(null);
    setReason("");
    setDialogError("");
  };

  const confirmRemove = async () => {
    if (!target) return;
    setRemoving(true);
    setDialogError("");
    try {
      const out = await request(`/admin/users/${Number(userId)}/remove-number`, {
        method: "POST",
        body: { draw_id: Number(drawId), n: target.n, reason: reason.trim() },
      });
      setTarget(null);
      setReason("");
      const msg = out.refund_cents > 0
        ? `Número ${pad2(out.n)} removido e ${brl(out.refund_cents)} estornado do saldo.`
        : `Número ${pad2(out.n)} removido e liberado na grade.`;
      notify?.({ open: true, sev: "success", msg });
      await load();
      onRemoved?.(out);
    } catch (e) {
      setDialogError(e.message);
    } finally {
      setRemoving(false);
    }
  };

  if (!validIds) {
    return (
      <Typography variant="body2" sx={{ opacity: 0.7 }}>
        Selecione um cliente e informe o sorteio para ver os números dele.
      </Typography>
    );
  }

  const numbers = data?.numbers || [];
  const removals = data?.removals || [];

  return (
    <Stack spacing={1.5} data-testid="user-draw-numbers">
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <Typography variant="subtitle1" fontWeight={800}>
          Números do cliente no sorteio #{Number(drawId)}
        </Typography>
        {data?.draw ? (
          <Chip
            size="small"
            label={open ? "Em andamento" : `Sorteio ${data.draw.status}`}
            color={open ? "success" : "default"}
            sx={{ fontWeight: 800 }}
          />
        ) : null}
        <Box sx={{ flex: 1 }} />
        <Button size="small" startIcon={<RefreshRoundedIcon />} onClick={load} disabled={loading}>
          Atualizar
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {data && !open && (
        <Alert severity="info">
          Só é possível remover números de um sorteio em andamento.
        </Alert>
      )}

      {loading && !data ? (
        <Stack alignItems="center" py={2}><CircularProgress size={22} /></Stack>
      ) : data && numbers.length === 0 ? (
        <Typography variant="body2" sx={{ opacity: 0.75 }}>
          Este cliente não tem números atribuídos neste sorteio.
        </Typography>
      ) : data ? (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Números do cliente no sorteio">
            <TableHead>
              <TableRow>
                <TableCell>Nº</TableCell>
                <TableCell>Origem</TableCell>
                <TableCell align="right">Estorno</TableCell>
                <TableCell>Atribuído em</TableCell>
                <TableCell align="right">Ação</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {numbers.map((item) => (
                <TableRow key={`${item.payment_id}-${item.n}`} hover>
                  <TableCell sx={{ fontWeight: 900 }}>{pad2(item.n)}</TableCell>
                  <TableCell>{item.kind_label}</TableCell>
                  <TableCell align="right">
                    {item.refund_cents > 0 ? brl(item.refund_cents) : "—"}
                  </TableCell>
                  <TableCell>{fmtDateTime(item.assigned_at)}</TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      disabled={!open}
                      aria-label={`Remover número ${pad2(item.n)}`}
                      onClick={() => {
                        setTarget(item);
                        setReason("");
                        setDialogError("");
                      }}
                    >
                      Remover
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}

      {removals.length > 0 && (
        <>
          <Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />
          <Typography variant="subtitle2" fontWeight={800}>Histórico de remoções</Typography>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Histórico de remoções">
              <TableHead>
                <TableRow>
                  <TableCell>Quando</TableCell>
                  <TableCell>Nº</TableCell>
                  <TableCell>Origem</TableCell>
                  <TableCell align="right">Estornado</TableCell>
                  <TableCell>Motivo</TableCell>
                  <TableCell>Quem</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {removals.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{fmtDateTime(r.created_at)}</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>{pad2(r.n)}</TableCell>
                    <TableCell>{r.kind_label}</TableCell>
                    <TableCell align="right">{r.refund_cents > 0 ? brl(r.refund_cents) : "—"}</TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>{r.reason}</TableCell>
                    <TableCell>{r.removed_by_name || r.removed_by_email || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      <Dialog open={Boolean(target)} onClose={closeDialog} fullWidth maxWidth="xs">
        <DialogTitle>Remover número {target ? pad2(target.n) : ""}?</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <DialogContentText>
              O número volta a ficar disponível na tabela e na grade do site.{" "}
              {target?.refund_cents > 0 ? (
                <>
                  <strong>{brl(target.refund_cents)}</strong> serão estornados do saldo do cliente.
                </>
              ) : (
                <>Não há crédito a estornar ({target?.kind_label?.toLowerCase()}): só libera o número.</>
              )}
            </DialogContentText>
            {target && target.kind === "purchase" && (
              <Alert severity="warning">
                Este número veio de uma compra. A remoção não devolve dinheiro pago ao cliente,
                só ajusta o saldo/crédito.
              </Alert>
            )}
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <TextField
              label="Motivo da remoção"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              multiline
              minRows={2}
              autoFocus
              inputProps={{ maxLength: 500 }}
              helperText="Obrigatório. Fica registrado no histórico, com seu nome e a data."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog} disabled={removing}>Cancelar</Button>
          <Button
            color="error"
            variant="contained"
            onClick={confirmRemove}
            disabled={removing || reason.trim().length < 3}
          >
            {removing ? "Removendo..." : "Remover número"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
