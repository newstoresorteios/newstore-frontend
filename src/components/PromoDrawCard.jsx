// Card dourado do sorteio PROMOCIONAL (landing).
// Exclusivo de um grupo de clientes: a grade é preenchida manualmente pelo
// admin, então aqui não há seleção nem compra. Clicar no card só expande/recolhe
// a grade (sem criar aba ou redirecionar).
import * as React from "react";
import { Box, ButtonBase, Chip, Collapse, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import cartaoDourado from "../assets/cartao-dourado.webp";

export const GOLD_GRADIENT = "linear-gradient(135deg, #F6E27A 0%, #D4A017 48%, #8F6B0F 100%)";
export const GOLD_TEXT_GRADIENT = "linear-gradient(90deg, #FFE98A, #E0B12A)";
export const GOLD_BORDER = "rgba(224,177,42,0.55)";

const pad2 = (n) => String(n).padStart(2, "0");

/* ---------- Flocos de ouro caindo (efeito decorativo, só CSS) ---------- */
const fall = keyframes`
  0%   { transform: translate3d(0, -12%, 0) rotate(0deg) rotateX(0deg); opacity: 0; }
  10%  { opacity: 1; }
  50%  { transform: translate3d(var(--sway), 55%, 0) rotate(180deg) rotateX(160deg); }
  90%  { opacity: 1; }
  100% { transform: translate3d(calc(var(--sway) * -0.6), 112%, 0) rotate(360deg) rotateX(320deg); opacity: 0; }
`;

// Valores fixos (sem Math.random) para o visual ser estável entre renders.
const FLAKES = Array.from({ length: 26 }, (_, i) => {
  const r = (k) => (Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1;
  const f = (k) => Math.abs(r(k));
  return {
    left: `${(i * 37 + f(1) * 18) % 100}%`,
    size: 4 + Math.round(f(2) * 7),
    duration: 7 + f(3) * 8,
    delay: -f(4) * 14,
    sway: `${Math.round((f(5) - 0.5) * 60)}px`,
    round: i % 3 === 0,
  };
});

export function GoldFlakes() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 0,
        "@media (prefers-reduced-motion: reduce)": { display: "none" },
      }}
    >
      {FLAKES.map((f, i) => (
        <Box
          key={i}
          sx={{
            "--sway": f.sway,
            position: "absolute",
            top: 0,
            left: f.left,
            width: f.size,
            height: f.round ? f.size : f.size * 1.5,
            borderRadius: f.round ? "50%" : "1px",
            background: "linear-gradient(135deg, #FFF3B0 0%, #E0B12A 55%, #8F6B0F 100%)",
            boxShadow: "0 0 6px rgba(255,214,90,0.75)",
            opacity: 0,
            animation: `${fall} ${f.duration}s linear ${f.delay}s infinite`,
          }}
        />
      ))}
    </Box>
  );
}

function WhatIsThis() {
  return (
    <Box
      sx={{
        mb: 3,
        p: { xs: 1.5, md: 2.5 },
        borderRadius: 2,
        border: `1px solid ${GOLD_BORDER}`,
        background: "rgba(0,0,0,0.35)",
      }}
    >
      <Typography
        sx={{
          fontWeight: 900,
          letterSpacing: 1,
          fontSize: { xs: 18, md: 22 },
          mb: 1.5,
          background: GOLD_TEXT_GRADIENT,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        O que é isso?
      </Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 2, md: 3 }} alignItems="center">
        <Box
          component="img"
          src={cartaoDourado}
          alt="Cartão dourado da edição de 10 anos da New Store"
          loading="lazy"
          sx={{
            width: { xs: "100%", md: "55%" },
            maxWidth: 460,
            borderRadius: 1.5,
            border: "1px solid rgba(255,233,138,0.45)",
            boxShadow: "0 10px 28px rgba(0,0,0,0.55), 0 0 22px rgba(212,160,23,0.25)",
          }}
        />
        <Stack spacing={1}>
          <Typography variant="body1" sx={{ fontWeight: 800, color: "#FFE98A" }}>
            Edição 10 anos • 100 cartões dourados
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.92 }}>
            Em comemoração aos 10 anos da New Store, enviamos em pedidos selecionados um cartão
            dourado numerado de 00 a 99.
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.92 }}>
            <strong>Nº</strong> — o número do seu cartão é o seu número neste sorteio.
            <br />
            <strong>10%</strong> — de desconto na sua próxima aquisição.
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.75 }}>
            A grade é preenchida pela própria New Store: não há compra de números.
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}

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
        position: "relative",
        transition: "box-shadow 160ms ease",
        "& > *:not([aria-hidden])": { position: "relative", zIndex: 1 },
      }}
    >
      <GoldFlakes />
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
            {draw.name}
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
            <Typography variant="body1" sx={{ mb: 2, opacity: 0.92, whiteSpace: "pre-line" }}>
              {draw.description}
            </Typography>
          ) : null}

          <WhatIsThis />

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

// Sem sorteio promocional ativo, o card continua visível (título padrão, a
// explicação do cartão dourado e a grade toda livre).
export const DEFAULT_PROMO_DRAW = Object.freeze({
  id: "default",
  name: "PROMOCIONAL",
  prize: null,
  description: null,
  number_count: 100,
  taken_count: 0,
  numbers: Array.from({ length: 100 }, (_, n) => ({ n, status: "free", initials: null })),
});

export default function PromoDrawCard({ apiBase }) {
  const [draws, setDraws] = React.useState(null); // null = carregando

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/promo-draws/landing`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const payload = res.ok ? await res.json() : null;
        if (alive) setDraws(Array.isArray(payload?.draws) ? payload.draws : []);
      } catch {
        // Silencioso: a API fora do ar não pode quebrar a landing.
        if (alive) setDraws([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [apiBase]);

  if (draws === null) return null; // evita piscar antes da resposta

  const shown = draws.length ? draws : [DEFAULT_PROMO_DRAW];

  return (
    <Stack spacing={2} data-testid="promo-draw-card">
      {shown.map((draw) => (
        <PromoDrawItem key={draw.id} draw={draw} />
      ))}
    </Stack>
  );
}
