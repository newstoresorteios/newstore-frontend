// src/AdminPromocional.jsx
// Painel ADMIN do sorteio PROMOCIONAL: o admin cria o sorteio e preenche a grade
// manualmente com os clientes (nome, e-mail, telefone, CPF e observações).
import * as React from "react";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Autocomplete,
  AppBar,
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  Container,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
} from "@mui/material";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import logoNewStore from "./Logo-branca-sem-fundo-768x132.png";
import { useAuth } from "./authContext";
import { GOLD_BORDER, GOLD_GRADIENT, GOLD_TEXT_GRADIENT } from "./components/PromoDrawCard";

const GOLD = "#D4A017";

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: GOLD, contrastText: "#1A1300" },
    background: { default: "#0E0E0E", paper: "#121212" },
  },
  shape: { borderRadius: 16 },
  typography: { fontFamily: ["Inter", "system-ui", "Segoe UI", "Roboto", "Arial"].join(",") },
});

/* ---------- API ---------- */
const RAW_BASE =
  process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_BASE || "/api";
const API_BASE = String(RAW_BASE).replace(/\/+$/, "");

const apiJoin = (path) => {
  const p = path.startsWith("/") ? path : `/${path}`;
  const baseHasApi = /\/api\/?$/.test(API_BASE);
  if (baseHasApi && p.startsWith("/api/")) return `${API_BASE}${p.slice(4)}`;
  if (!baseHasApi && !p.startsWith("/api/")) return `${API_BASE}/api${p}`;
  return `${API_BASE}${p}`;
};

const authHeaders = () => {
  const tk =
    localStorage.getItem("ns_auth_token") ||
    sessionStorage.getItem("ns_auth_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    sessionStorage.getItem("token");
  return tk
    ? { Authorization: `Bearer ${String(tk).replace(/^Bearer\s+/i, "").replace(/^["']|["']$/g, "")}` }
    : {};
};

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(apiJoin(path), {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    credentials: "omit",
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
    throw new Error(payload?.message || payload?.error || `Erro ${res.status}`);
  }
  return payload || {};
}

/* ---------- helpers ---------- */
const pad2 = (n) => String(n).padStart(2, "0");

const STATUS_LABEL = {
  draft: "Rascunho (oculto)",
  active: "Ativo (visível no site)",
  closed: "Encerrado",
  cancelled: "Cancelado",
};

const EMPTY_DRAW_FORM = { name: "", description: "", number_count: 100, status: "draft" };
const EMPTY_ENTRY_FORM = { n: "", user_id: null, customer_name: "", email: "", phone: "", cpf: "", notes: "" };

const drawToForm = (d) => ({
  name: d.name || "",
  description: d.description || "",
  number_count: d.number_count ?? 100,
  status: d.status || "draft",
});

const entryToForm = (e) => ({
  n: String(e.n),
  user_id: e.user_id ?? null,
  customer_name: e.customer_name || "",
  email: e.email || "",
  phone: e.phone || "",
  cpf: e.cpf || "",
  notes: e.notes || "",
});

const formatCpf = (cpf) =>
  cpf && /^\d{11}$/.test(cpf) ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : cpf || "—";

function GoldButton({ children, ...props }) {
  return (
    <Button
      variant="contained"
      {...props}
      sx={{
        borderRadius: 999,
        px: 3,
        fontWeight: 900,
        color: "#1A1300",
        background: GOLD_GRADIENT,
        "&:hover": { filter: "brightness(1.08)", background: GOLD_GRADIENT },
        "&.Mui-disabled": { opacity: 0.5, color: "#1A1300" },
        ...(props.sx || {}),
      }}
    >
      {children}
    </Button>
  );
}

/**
 * Campo com busca na base de clientes cadastrados enquanto o admin digita
 * (nome, e-mail, telefone ou CPF). Escolher uma opção preenche o formulário e
 * vincula a entrada ao cadastro (user_id). Digitar livremente continua valendo:
 * o cliente pode não ter conta no site.
 */
function CustomerSearchField({ label, value, onType, onPick, required = false, inputProps }) {
  const [options, setOptions] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const reqId = React.useRef(0);

  React.useEffect(() => {
    const term = String(value || "").trim();
    if (term.length < 2) {
      setOptions([]);
      setLoading(false);
      return undefined;
    }
    const id = ++reqId.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await api(`/api/admin/promo-draws/customers/search?q=${encodeURIComponent(term)}`);
        if (id === reqId.current) setOptions(data.customers || []);
      } catch {
        if (id === reqId.current) setOptions([]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <Autocomplete
      freeSolo
      options={options}
      filterOptions={(x) => x}
      inputValue={value}
      loading={loading}
      loadingText="Buscando..."
      getOptionLabel={(o) => (typeof o === "string" ? o : o.name || "")}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onInputChange={(_, text, reason) => {
        if (reason === "input" || reason === "clear") onType(text);
      }}
      onChange={(_, option) => {
        if (option && typeof option !== "string") onPick(option);
      }}
      renderOption={(props, o) => (
        <li {...props} key={o.id}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700 }} noWrap>{o.name || "(sem nome)"}</Typography>
            <Typography variant="caption" sx={{ opacity: 0.75 }} noWrap>
              {[o.email, o.phone, o.cpf ? formatCpf(o.cpf) : ""].filter(Boolean).join(" • ")}
            </Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required={required}
          inputProps={{ ...params.inputProps, ...inputProps }}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? <CircularProgress size={16} color="inherit" /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}

function DrawForm({ form, setForm, disabled }) {
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  return (
    <Stack spacing={2}>
      <TextField
        label="Título (nome do prêmio)"
        value={form.name}
        onChange={set("name")}
        required
        disabled={disabled}
        helperText="Aparece como título do card dourado no site."
        inputProps={{ maxLength: 255 }}
      />
      <TextField
        label="Como funciona"
        value={form.description}
        onChange={set("description")}
        multiline
        minRows={3}
        disabled={disabled}
        helperText="Texto explicativo mostrado ao abrir o card."
        inputProps={{ maxLength: 2000 }}
      />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField
          label="Quantidade de números"
          type="number"
          value={form.number_count}
          onChange={set("number_count")}
          disabled={disabled}
          inputProps={{ min: 1, max: 1000, step: 1 }}
          helperText="A grade do site exibe 10 por linha."
          sx={{ flex: 1 }}
        />
        <TextField select label="Status" value={form.status} onChange={set("status")} disabled={disabled} sx={{ flex: 1 }}>
          {Object.entries(STATUS_LABEL).map(([value, label]) => (
            <MenuItem key={value} value={value}>{label}</MenuItem>
          ))}
        </TextField>
      </Stack>
    </Stack>
  );
}

function AdminGrid({ draw, entries, onPick }) {
  const byN = React.useMemo(() => new Map(entries.map((e) => [Number(e.n), e])), [entries]);
  const initials = (name) => {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "";
    const first = Array.from(parts[0])[0] || "";
    const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] || "" : "";
    return (first + last).toLocaleUpperCase("pt-BR");
  };
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(10, minmax(0, 1fr))",
        gap: { xs: 0.75, md: 1.2 },
        maxWidth: 640,
        mx: "auto",
      }}
    >
      {Array.from({ length: Number(draw.number_count) }).map((_, n) => {
        const entry = byN.get(n);
        return (
          <ButtonBase
            key={n}
            onClick={() => onPick(n, entry)}
            aria-label={entry ? `Número ${pad2(n)}: ${entry.customer_name}` : `Número ${pad2(n)} livre`}
            title={entry ? entry.customer_name : "Livre — clique para adicionar cliente"}
            sx={{
              aspectRatio: "1 / 1",
              borderRadius: 1.2,
              fontWeight: 800,
              fontSize: { xs: 12, md: 14 },
              position: "relative",
              ...(entry
                ? { background: GOLD_GRADIENT, color: "#1A1300", border: "2px solid rgba(255,233,138,0.45)" }
                : { background: "rgba(212,160,23,0.06)", color: "rgba(255,233,138,0.6)", border: "2px dashed rgba(224,177,42,0.3)" }),
            }}
          >
            {pad2(n)}
            {entry ? (
              <Box component="span" sx={{ position: "absolute", right: 3, bottom: 1, fontSize: { xs: 7, md: 9 }, fontWeight: 900 }}>
                {initials(entry.customer_name)}
              </Box>
            ) : null}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export default function AdminPromocional() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [menuEl, setMenuEl] = React.useState(null);

  const [draws, setDraws] = React.useState([]);
  const [selectedId, setSelectedId] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [entries, setEntries] = React.useState([]);
  const [removals, setRemovals] = React.useState([]);
  const [managedId, setManagedId] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const [newOpen, setNewOpen] = React.useState(false);
  const [newForm, setNewForm] = React.useState(EMPTY_DRAW_FORM);
  const [editForm, setEditForm] = React.useState(EMPTY_DRAW_FORM);

  const [entryDialog, setEntryDialog] = React.useState(null); // { id|null, form }
  const [entryError, setEntryError] = React.useState("");
  const [confirm, setConfirm] = React.useState(null); // { kind: 'draw' }
  const [removal, setRemoval] = React.useState(null); // { entry, reason }
  const [removalError, setRemovalError] = React.useState("");

  const loadList = React.useCallback(async (preferId) => {
    setLoading(true);
    try {
      const data = await api("/api/admin/promo-draws");
      const list = data.draws || [];
      setDraws(list);
      setError("");
      return list.length ? (preferId && list.some((d) => d.id === preferId) ? preferId : list[0].id) : null;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDraw = React.useCallback(async (id) => {
    if (!id) {
      setSelected(null);
      setEntries([]);
      setRemovals([]);
      return;
    }
    try {
      const data = await api(`/api/admin/promo-draws/${id}`);
      setSelected(data.draw);
      setEntries(data.entries || []);
      setRemovals(data.removals || []);
      setEditForm(drawToForm(data.draw));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const id = await loadList();
      if (!alive) return;
      setSelectedId(id);
      await loadDraw(id);
    })();
    return () => {
      alive = false;
    };
  }, [loadList, loadDraw]);

  const refresh = async (preferId = selectedId) => {
    const id = await loadList(preferId);
    setSelectedId(id);
    await loadDraw(id);
  };

  const selectDraw = async (id) => {
    setSelectedId(id);
    setNotice("");
    await loadDraw(id);
  };

  const buildDrawBody = (form) => ({
    name: form.name,
    description: form.description,
    number_count: Number(form.number_count),
    status: form.status,
  });

  const createDraw = async () => {
    setBusy(true);
    try {
      const data = await api("/api/admin/promo-draws", { method: "POST", body: buildDrawBody(newForm) });
      setNewOpen(false);
      setNewForm(EMPTY_DRAW_FORM);
      setNotice("Sorteio promocional criado.");
      await refresh(data.draw.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveDraw = async () => {
    setBusy(true);
    try {
      await api(`/api/admin/promo-draws/${selectedId}`, { method: "PATCH", body: buildDrawBody(editForm) });
      setNotice("Alterações salvas.");
      await refresh(selectedId);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const openEntryDialog = (n, entry) => {
    setEntryError("");
    setEntryDialog(
      entry
        ? { id: entry.id, form: entryToForm(entry), removeReason: "" }
        : { id: null, form: { ...EMPTY_ENTRY_FORM, n: n === undefined ? "" : String(n) } }
    );
  };

  const saveEntry = async () => {
    setBusy(true);
    setEntryError("");
    const f = entryDialog.form;
    const body = {
      user_id: f.user_id,
      customer_name: f.customer_name,
      email: f.email,
      phone: f.phone,
      cpf: f.cpf,
      notes: f.notes,
    };
    if (String(f.n).trim() !== "") body.n = Number(f.n);
    try {
      if (entryDialog.id) {
        await api(`/api/admin/promo-draws/${selectedId}/entries/${entryDialog.id}`, { method: "PATCH", body });
      } else {
        await api(`/api/admin/promo-draws/${selectedId}/entries`, { method: "POST", body });
      }
      setEntryDialog(null);
      setNotice(entryDialog.id ? "Cliente atualizado." : "Cliente adicionado à grade.");
      await refresh(selectedId);
    } catch (e) {
      setEntryError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const doConfirm = async () => {
    setBusy(true);
    try {
      await api(`/api/admin/promo-draws/${selectedId}`, { method: "DELETE" });
      setNotice("Sorteio promocional excluído.");
      setConfirm(null);
      await refresh(null);
    } catch (e) {
      setError(e.message);
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  // Remove o cliente da grade: motivo obrigatório, fica no histórico (quem/quando/por quê).
  const managed = entries.find((x) => x.id === managedId) || null;

  const doRemove = async () => {
    if (!removal) return;
    setBusy(true);
    setRemovalError("");
    try {
      const out = await api(`/api/admin/promo-draws/${selectedId}/entries/${removal.entry.id}/remove`, {
        method: "POST",
        body: { reason: removal.reason.trim() },
      });
      setRemoval(null);
      setManagedId(null);
      setNotice(`Número ${pad2(out.n ?? removal.entry.n)} liberado e cliente removido da grade.`);
      await loadDraw(selectedId);
      await loadList(selectedId);
    } catch (e) {
      setRemovalError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Retirar o número direto da tela do cliente (motivo obrigatório).
  const removeFromEditDialog = async () => {
    if (!entryDialog?.id) return;
    setBusy(true);
    setEntryError("");
    try {
      const out = await api(`/api/admin/promo-draws/${selectedId}/entries/${entryDialog.id}/remove`, {
        method: "POST",
        body: { reason: (entryDialog.removeReason || "").trim() },
      });
      setEntryDialog(null);
      setManagedId(null);
      setNotice(`Número ${pad2(out.n ?? entryDialog.form.n)} retirado e liberado na grade.`);
      await loadDraw(selectedId);
      await loadList(selectedId);
    } catch (e) {
      setEntryError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const setEntryField = (key) => (event) =>
    setEntryDialog((d) => ({ ...d, form: { ...d.form, [key]: event.target.value } }));

  // Digitar à mão em um campo de identificação desfaz o vínculo com o cadastro:
  // passa a ser outra pessoa até que se escolha outra opção da busca.
  const typeEntryField = (key) => (text) =>
    setEntryDialog((d) => ({ ...d, form: { ...d.form, [key]: text, user_id: null } }));

  const pickCustomer = (c) =>
    setEntryDialog((d) => ({
      ...d,
      form: {
        ...d.form,
        user_id: c.id,
        customer_name: c.name || "",
        email: c.email || "",
        phone: c.phone || "",
        cpf: c.cpf || "",
      },
    }));

  const newValid = newForm.name.trim().length > 0 && Number(newForm.number_count) >= 1;
  const editValid = editForm.name.trim().length > 0 && Number(editForm.number_count) >= 1;
  const entryValid = entryDialog?.form.customer_name.trim().length > 0;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />

      <AppBar position="sticky" elevation={0} sx={{ borderBottom: `1px solid ${GOLD_BORDER}` }}>
        <Toolbar sx={{ position: "relative", minHeight: 64 }}>
          <IconButton edge="start" color="inherit" onClick={() => navigate("/admin")} aria-label="Voltar">
            <ArrowBackIosNewRoundedIcon />
          </IconButton>
          <Box component={RouterLink} to="/admin" sx={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}>
            <Box component="img" src={logoNewStore} alt="NEW STORE" sx={{ height: 40 }} />
          </Box>
          <IconButton color="inherit" sx={{ ml: "auto" }} onClick={(e) => setMenuEl(e.currentTarget)} aria-label="Conta">
            <AccountCircleRoundedIcon />
          </IconButton>
          <Menu
            anchorEl={menuEl}
            open={Boolean(menuEl)}
            onClose={() => setMenuEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
          >
            <MenuItem onClick={() => { setMenuEl(null); navigate("/admin"); }}>Painel (Admin)</MenuItem>
            <Divider />
            <MenuItem onClick={() => { setMenuEl(null); logout(); navigate("/"); }}>Sair</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Container maxWidth="md" sx={{ py: { xs: 4, md: 8 } }}>
        <Stack spacing={3}>
          <Typography
            sx={{
              fontWeight: 900,
              textAlign: "center",
              lineHeight: 1.1,
              fontSize: { xs: 28, md: 48 },
              letterSpacing: 2,
              background: GOLD_TEXT_GRADIENT,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            SORTEIO PROMOCIONAL
          </Typography>
          <Typography sx={{ textAlign: "center", opacity: 0.8 }}>
            Grade exclusiva de clientes selecionados. Os números são atribuídos manualmente — não há compra pelo site.
          </Typography>

          {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
          {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}

          {/* Lista + novo */}
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 4, borderColor: GOLD_BORDER }}>
            <Stack spacing={2}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
                <Typography variant="h6" sx={{ fontWeight: 900 }}>Sorteios promocionais</Typography>
                <GoldButton onClick={() => setNewOpen((v) => !v)} disabled={busy}>
                  NOVO SORTEIO PROMOCIONAL
                </GoldButton>
              </Stack>

              {newOpen && (
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, borderColor: GOLD_BORDER, background: "rgba(212,160,23,0.05)" }}>
                  <Stack spacing={2.5}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>Novo sorteio promocional</Typography>
                    <DrawForm form={newForm} setForm={setNewForm} disabled={busy} />
                    <Stack direction="row" spacing={1.5}>
                      <GoldButton onClick={createDraw} disabled={!newValid || busy}>
                        {busy ? "CRIANDO..." : "CRIAR SORTEIO"}
                      </GoldButton>
                      <Button onClick={() => setNewOpen(false)} disabled={busy}>CANCELAR</Button>
                    </Stack>
                  </Stack>
                </Paper>
              )}

              {!loading && !draws.length && (
                <Alert severity="info" sx={{ bgcolor: "rgba(212,160,23,0.10)" }}>
                  Nenhum sorteio promocional cadastrado.
                </Alert>
              )}

              {draws.map((d) => {
                const active = d.id === selectedId;
                return (
                  <ButtonBase
                    key={d.id}
                    onClick={() => selectDraw(d.id)}
                    sx={{
                      width: "100%",
                      textAlign: "left",
                      p: 2,
                      borderRadius: 2,
                      border: `1px solid ${active ? "rgba(255,233,138,0.8)" : GOLD_BORDER}`,
                      background: active ? "rgba(212,160,23,0.16)" : "rgba(212,160,23,0.05)",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 2,
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 800 }}>#{d.id} • {d.name}</Typography>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        {d.taken_count}/{d.number_count} números atribuídos
                      </Typography>
                    </Box>
                    <Chip size="small" label={STATUS_LABEL[d.status] || d.status} sx={{ borderColor: GOLD_BORDER, color: "#FFE98A" }} variant="outlined" />
                  </ButtonBase>
                );
              })}
            </Stack>
          </Paper>

          {/* Sorteio selecionado */}
          {selected && (
            <>
              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 4, borderColor: GOLD_BORDER }}>
                <Stack spacing={2.5}>
                  <Typography variant="h6" sx={{ fontWeight: 900 }}>Editando sorteio #{selected.id}</Typography>
                  <DrawForm form={editForm} setForm={setEditForm} disabled={busy} />
                  <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                    <GoldButton onClick={saveDraw} disabled={!editValid || busy}>SALVAR</GoldButton>
                    <Button
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => setConfirm({ kind: "draw" })}
                      disabled={busy}
                      sx={{ borderRadius: 999, px: 3 }}
                    >
                      EXCLUIR SORTEIO
                    </Button>
                  </Stack>
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 4, borderColor: GOLD_BORDER }}>
                <Stack spacing={2.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
                    <Typography variant="h6" sx={{ fontWeight: 900 }}>
                      Grade de clientes ({entries.length}/{selected.number_count})
                    </Typography>
                    <GoldButton startIcon={<PersonAddAlt1RoundedIcon />} onClick={() => openEntryDialog()} disabled={busy || entries.length >= selected.number_count}>
                      ADICIONAR CLIENTE
                    </GoldButton>
                  </Stack>
                  <Typography variant="body2" sx={{ opacity: 0.75 }}>
                    Clique em um número livre para atribuí-lo a um cliente, ou em um número dourado para editar.
                  </Typography>

                  <AdminGrid draw={selected} entries={entries} onPick={openEntryDialog} />

                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderColor: GOLD_BORDER, background: "rgba(212,160,23,0.05)" }}>
                    <Stack spacing={2} aria-label="Gerenciar cliente da grade">
                      <Typography sx={{ fontWeight: 800 }}>Gerenciar cliente da grade</Typography>
                      {entries.length === 0 ? (
                        <Typography sx={{ opacity: 0.7 }}>Nenhum cliente adicionado ainda.</Typography>
                      ) : (
                        <>
                          <Autocomplete
                            options={entries}
                            value={managed}
                            onChange={(_, v) => setManagedId(v ? v.id : null)}
                            getOptionLabel={(o) => `${pad2(o.n)} — ${o.customer_name}`}
                            isOptionEqualToValue={(a, b) => a.id === b.id}
                            noOptionsText="Nenhum cliente encontrado"
                            renderInput={(params) => (
                              <TextField {...params} label="Cliente (número ou nome)" helperText="Escolha quem você quer editar ou remover da grade." />
                            )}
                          />
                          {managed && (
                            <>
                              <TextField label="Número" value={pad2(managed.n)} InputProps={{ readOnly: true }} />
                              <TextField label="Nome do cliente" value={managed.customer_name || ""} InputProps={{ readOnly: true }} />
                              {managed.user_id ? (
                                <Chip color="primary" size="small" label={`Vinculado ao cadastro #${managed.user_id}`} sx={{ alignSelf: "flex-start", fontWeight: 800 }} />
                              ) : (
                                <Typography variant="caption" sx={{ opacity: 0.6, mt: -1 }}>
                                  Sem vínculo: cliente sem cadastro no site.
                                </Typography>
                              )}
                              <TextField label="E-mail" value={managed.email || ""} InputProps={{ readOnly: true }} />
                              <TextField label="Telefone" value={managed.phone || ""} InputProps={{ readOnly: true }} />
                              <TextField label="CPF" value={formatCpf(managed.cpf) || ""} InputProps={{ readOnly: true }} />
                              <TextField label="Observações" value={managed.notes || ""} multiline minRows={2} InputProps={{ readOnly: true }} />
                              <Stack direction="row" spacing={1} justifyContent="flex-end">
                                <Button variant="outlined" startIcon={<EditOutlinedIcon />} aria-label={`Editar ${managed.customer_name}`} onClick={() => openEntryDialog(managed.n, managed)} sx={{ borderColor: GOLD_BORDER, color: "#FFE98A" }}>
                                  EDITAR
                                </Button>
                                <Button
                                  color="error"
                                  variant="outlined"
                                  startIcon={<DeleteOutlineRoundedIcon />}
                                  aria-label={`Remover ${managed.customer_name}`}
                                  onClick={() => {
                                    setRemoval({ entry: managed, reason: "" });
                                    setRemovalError("");
                                  }}
                                >
                                  REMOVER
                                </Button>
                              </Stack>
                            </>
                          )}
                        </>
                      )}
                    </Stack>
                  </Paper>

                  {removals.length > 0 && (
                    <>
                      <Divider sx={{ borderColor: GOLD_BORDER }} />
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Histórico de remoções</Typography>
                      <Stack spacing={1}>
                        {removals.map((r) => (
                          <Paper key={r.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2, borderColor: "rgba(255,255,255,0.12)" }}>
                            <Stack direction="row" spacing={1} alignItems="baseline" flexWrap="wrap" useFlexGap>
                              <Typography sx={{ fontWeight: 900, color: "#FFE98A" }}>{pad2(r.n)}</Typography>
                              <Typography sx={{ fontWeight: 700 }}>{r.customer_name}</Typography>
                              <Typography variant="caption" sx={{ opacity: 0.7 }}>
                                {r.created_at ? new Date(r.created_at).toLocaleString("pt-BR") : ""}
                              </Typography>
                            </Stack>
                            <Typography variant="body2" sx={{ mt: 0.5 }}>Motivo: {r.reason}</Typography>
                            <Typography variant="caption" sx={{ opacity: 0.7 }}>
                              Removido por {r.removed_by_name || r.removed_by_email || "—"}
                            </Typography>
                          </Paper>
                        ))}
                      </Stack>
                    </>
                  )}
                </Stack>
              </Paper>
            </>
          )}
        </Stack>
      </Container>

      {/* Adicionar / editar cliente */}
      <Dialog open={Boolean(entryDialog)} onClose={() => !busy && setEntryDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{entryDialog?.id ? "Editar cliente" : "Adicionar cliente"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {entryError && <Alert severity="error">{entryError}</Alert>}
            <TextField
              label="Número"
              type="number"
              value={entryDialog?.form.n ?? ""}
              onChange={setEntryField("n")}
              helperText={entryDialog?.id ? "Altere para mover o cliente para outro número." : "Deixe em branco para usar o primeiro número livre."}
              inputProps={{ min: 0, step: 1 }}
            />
            <Typography variant="caption" sx={{ opacity: 0.75, mt: -0.5 }}>
              Comece a digitar o nome, e-mail, telefone ou CPF para buscar na base de clientes cadastrados.
            </Typography>
            <CustomerSearchField
              label="Nome do cliente"
              value={entryDialog?.form.customer_name ?? ""}
              onType={typeEntryField("customer_name")}
              onPick={pickCustomer}
              required
              inputProps={{ maxLength: 255 }}
            />
            {entryDialog?.form.user_id ? (
              <Chip
                color="primary"
                size="small"
                label={`Vinculado ao cadastro #${entryDialog.form.user_id}`}
                onDelete={() => setEntryDialog((d) => ({ ...d, form: { ...d.form, user_id: null } }))}
                sx={{ alignSelf: "flex-start", fontWeight: 800 }}
              />
            ) : (
              <Typography variant="caption" sx={{ opacity: 0.6, mt: -1 }}>
                Sem vínculo: cliente sem cadastro no site (dados digitados manualmente).
              </Typography>
            )}
            <CustomerSearchField
              label="E-mail"
              value={entryDialog?.form.email ?? ""}
              onType={typeEntryField("email")}
              onPick={pickCustomer}
              inputProps={{ maxLength: 255 }}
            />
            <CustomerSearchField
              label="Telefone"
              value={entryDialog?.form.phone ?? ""}
              onType={typeEntryField("phone")}
              onPick={pickCustomer}
              inputProps={{ maxLength: 40, inputMode: "tel" }}
            />
            <CustomerSearchField
              label="CPF"
              value={entryDialog?.form.cpf ?? ""}
              onType={typeEntryField("cpf")}
              onPick={pickCustomer}
              inputProps={{ maxLength: 14, inputMode: "numeric" }}
            />
            <TextField label="Observações" value={entryDialog?.form.notes ?? ""} onChange={setEntryField("notes")} multiline minRows={2} inputProps={{ maxLength: 1000 }} />

            {entryDialog?.id && (
              <Box sx={{ border: "1px solid rgba(211,47,47,0.5)", borderRadius: 2, p: 1.5 }}>
                <Stack spacing={1.5}>
                  <Typography sx={{ fontWeight: 800 }}>Retirar número da grade</Typography>
                  <Typography variant="caption" sx={{ opacity: 0.75 }}>
                    O cliente sai da grade e o número volta a ficar livre. Fica registrado no histórico.
                  </Typography>
                  <TextField
                    label="Motivo da retirada"
                    value={entryDialog.removeReason || ""}
                    onChange={(ev) => setEntryDialog((d) => ({ ...d, removeReason: ev.target.value }))}
                    multiline
                    minRows={2}
                    inputProps={{ maxLength: 500 }}
                    helperText="Obrigatório (mínimo 3 caracteres)."
                  />
                  <Button
                    color="error"
                    variant="outlined"
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={removeFromEditDialog}
                    disabled={busy || (entryDialog.removeReason || "").trim().length < 3}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    RETIRAR NÚMERO
                  </Button>
                </Stack>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEntryDialog(null)} disabled={busy}>CANCELAR</Button>
          <GoldButton onClick={saveEntry} disabled={!entryValid || busy}>
            {busy ? "SALVANDO..." : "SALVAR"}
          </GoldButton>
        </DialogActions>
      </Dialog>

      {/* Confirmação de exclusão do sorteio */}
      <Dialog open={Boolean(confirm)} onClose={() => !busy && setConfirm(null)}>
        <DialogTitle>Excluir sorteio promocional</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`Excluir "${selected?.name}" e todos os ${entries.length} cliente(s) da grade? Essa ação não pode ser desfeita.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} disabled={busy}>CANCELAR</Button>
          <Button onClick={doConfirm} color="error" variant="contained" disabled={busy}>
            {busy ? "AGUARDE..." : "EXCLUIR"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Remoção de cliente da grade (motivo obrigatório) */}
      <Dialog open={Boolean(removal)} onClose={() => !busy && setRemoval(null)} fullWidth maxWidth="xs">
        <DialogTitle>Remover cliente da grade</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <DialogContentText>
              {removal ? `Remover ${removal.entry.customer_name} (nº ${pad2(removal.entry.n)})? O número volta a ficar livre na grade.` : ""}
            </DialogContentText>
            {removalError && <Alert severity="error">{removalError}</Alert>}
            <TextField
              label="Motivo da remoção"
              value={removal?.reason || ""}
              onChange={(ev) => setRemoval((r) => ({ ...r, reason: ev.target.value }))}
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
          <Button onClick={() => setRemoval(null)} disabled={busy}>CANCELAR</Button>
          <Button onClick={doRemove} color="error" variant="contained" disabled={busy || (removal?.reason || "").trim().length < 3}>
            {busy ? "AGUARDE..." : "REMOVER"}
          </Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
}
