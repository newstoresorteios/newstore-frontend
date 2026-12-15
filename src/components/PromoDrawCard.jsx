// Card dourado do sorteio PROMOCIONAL (landing).
// Exclusivo de um grupo de clientes: a grade é preenchida manualmente pelo
// admin, então aqui não há seleção nem compra. Clicar no card só expande/recolhe
// a grade (sem criar aba ou redirecionar).
import * as React from "react";
import { Box, ButtonBase, Chip, Collapse, Stack, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

export const GOLD_GRADIENT = "linear-gradient(135deg, #F6E27A 0%, #D4A017 48%, #8F6B0F 100%)";
export const GOLD_TEXT_GRADIENT = "linear-gradient(90deg, #FFE98A, #E0B12A)";
export const GOLD_BORDER = "rgba(224,177,42,0.55)";

const pad2 = (n) => String(n).padStart(2, "0");

export function PromoGrid({ numbers }) {
  const columns = 10;
  return (
    <Box
      role="grid"
      aria-label="Grade do sorteio promocional"
      sx={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: { xs: 1, md: 1.2 },
        width: "100%",
        maxWidth: 640,
        mx: "auto",
      }}
    >
      {numbers.map((item) => {
        const taken = item.status === "taken";
        return (
          <Box
            key={item.n}
            role="gridcell"
            aria-label={taken ? `Número ${pad2(item.n)} atribuído` : `Número ${pad2(item.n)} livre`}
            sx={{
              aspectRatio: "1 / 1",
              borderRadius: 1.2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              userSelect: "none",
              cursor: "default",
              fontWeight: 800,
              fontVariantNumeric: "tabular-nums",
              ...(taken
                ? {
                    background: GOLD_GRADIENT,
                    border: "2px solid rgba(255,233,138,0.45)",
                    color: "#1A1300",
                    boxShadow: "0 0 10px rgba(212,160,23,0.28)",
                  }
                : {
                    background: "rgba(212,160,23,0.06)",
                    border: "2px solid rgba(224,177,42,0.22)",
                    color: "rgba(255,233,138,0.55)",
                  }),
            }}
          >
            <span>{pad2(item.n)}</span>
            {taken && item.initials ? (
              <Box
                component="span"
                sx={{
                  position: "absolute",
                  right: 4,
                  bottom: 2,
                  fontSize: { xs: 8, md: 10 },
                  fontWeight: 900,
                  lineHeight: 1,
                }}
              >
                {item.initials}
              </Box>
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}

function PromoDrawItem({ draw, defaultOpen = false }) {
  const [open, setOpen] = React.useState(defaultOpen);
  const panelId = `promo-draw-panel-${draw.id}`;

  return (
    <Box
      sx={{
        borderRadius: 2,
        border: `1px solid ${GOLD_BORDER}`,
        background:
          "linear-gradient(135deg, rgba(246,226,122,0.14), rgba(212,160,23,0.10) 55%, rgba(143,107,15,0.16))",
        boxShadow: open ? "0 0 24px rgba(212,160,23,0.18)" : "0 0 12px rgba(212,160,23,0.10)",
        overflow: "hidden",
        transition: "box-shadow 160ms ease",
      }}
    >
      <ButtonBase
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        sx={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          textAlign: "left",
          p: { xs: 1.75, md: 2.25 },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontWeight: 900,
              letterSpacing: 3,
              fontSize: { xs: 22, md: 30 },
              lineHeight: 1.1,
              background: GOLD_TEXT_GRADIENT,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            PROMOCIONAL
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, opacity: 0.85 }}>
            {draw.name}
            {draw.prize ? ` • ${draw.prize}` : ""}
          </Typography>
          <Typography variant="caption" sx={{ color: "rgba(255,233,138,0.8)" }}>
            Sorteio exclusivo para clientes selecionados • {draw.taken_count}/{draw.number_count} números
          </Typography>
        </Box>
        <ExpandMoreIcon
          sx={{
            color: "#E0B12A",
            fontSize: 34,
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 160ms ease",
          }}
        />
      </ButtonBase>

      <Collapse in={open} timeout="auto" unmountOnExit>
        <Box id={panelId} sx={{ px: { xs: 1.5, md: 3 }, pb: { xs: 2, md: 3 } }}>
          {draw.description ? (
            <Typography variant="body2" sx={{ mb: 2, opacity: 0.9, whiteSpace: "pre-line" }}>
              {draw.description}
            </Typography>
          ) : null}

          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Chip
              size="small"
              label="ATRIBUÍDO"
              sx={{ background: GOLD_GRADIENT, color: "#1A1300", fontWeight: 800 }}
            />
            <Chip
              size="small"
              label="LIVRE"
              variant="outlined"
              sx={{ borderColor: GOLD_BORDER, color: "rgba(255,233,138,0.7)", fontWeight: 700 }}
            />
            <Typography variant="caption" sx={{ opacity: 0.75 }}>
              Números atribuídos pela New Store — não disponíveis para compra.
            </Typography>
          </Stack>

          <PromoGrid numbers={draw.numbers} />
        </Box>
      </Collapse>
    </Box>
  );
}

export default function PromoDrawCard({ apiBase }) {
  const [draws, setDraws] = React.useState([]);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/promo-draws/landing`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok) return;
        const payload = await res.json();
        if (alive && Array.isArray(payload?.draws)) setDraws(payload.draws);
      } catch {
        // Silencioso: o promocional é opcional e não pode quebrar a landing.
      }
    })();
    return () => {
      alive = false;
    };
  }, [apiBase]);

  if (!draws.length) return null;

  return (
    <Stack spacing={2} data-testid="promo-draw-card">
      {draws.map((draw) => (
        <PromoDrawItem key={draw.id} draw={draw} />
      ))}
    </Stack>
  );
}
