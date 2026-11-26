// src/LojaPage.jsx
//
// Loja de Prêmios — catálogo público (/loja).
//
// Lê exclusivamente o catálogo curado do backend NewStore (PostgreSQL).
// Nunca consulta a Tray: a página continua funcionando mesmo com a Tray fora do ar.
//
// Neste protótipo NÃO existe resgate: nada de debitar saldo, criar pedido
// ou reservar estoque.

import * as React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Container,
  Divider,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import ImageNotSupportedRoundedIcon from "@mui/icons-material/ImageNotSupportedRounded";
import RedeemRoundedIcon from "@mui/icons-material/RedeemRounded";

import { listPublicProducts, describeApiError } from "./services/rewardStore";
import StoreProfileHeader from "./components/rewardStore/StoreProfileHeader";
import LojaShell, { useStoreWallet } from "./components/rewardStore/LojaShell";
import { displayDescription } from "./components/rewardStore/productCopy";
import { useAuth } from "./authContext";


export function formatNsCredits(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const hasFraction = Math.abs(n % 1) > 1e-9;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2 });
}

/** Placeholder local: usado apenas quando a Tray realmente não tem imagem. */
function ImagePlaceholder() {
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "rgba(255,255,255,0.04)",
        color: "rgba(255,255,255,0.25)",
      }}
    >
      <ImageNotSupportedRoundedIcon sx={{ fontSize: 48 }} />
    </Box>
  );
}

/** Imagem em proporção fixa, para os cards ficarem alinhados independente do produto. */
function ProductImage({ src, alt, ratio = "78%" }) {
  const [failed, setFailed] = React.useState(false);
  return (
    <Box sx={{ position: "relative", width: "100%", pt: ratio, bgcolor: "#fff", overflow: "hidden" }}>
      {!src || failed ? (
        <ImagePlaceholder />
      ) : (
        <Box
          component="img"
          src={src}
          alt={alt || ""}
          loading="lazy"
          onError={() => setFailed(true)}
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            p: 2,
            transition: "transform 220ms ease",
          }}
        />
      )}
    </Box>
  );
}

const CHIP_LABEL_SX = {
  height: "auto",
  maxWidth: "100%",
  "& .MuiChip-label": {
    overflow: "visible",
    whiteSpace: "nowrap",
    textOverflow: "clip",
  },
};

export function AvailabilityChip({ isAvailable }) {
  return isAvailable ? (
    <Chip
      size="small"
      label="DISPONÍVEL"
      sx={{ ...CHIP_LABEL_SX, bgcolor: "primary.main", color: "#0E0E0E", fontWeight: 800, letterSpacing: 0.4 }}
    />
  ) : (
    <Chip
      size="small"
      label="INDISPONÍVEL"
      sx={{
        ...CHIP_LABEL_SX,
        bgcolor: "rgba(20,20,20,0.88)",
        color: "#fff",
        fontWeight: 800,
        letterSpacing: 0.4,
        border: "1px solid rgba(255,255,255,0.28)",
      }}
    />
  );
}

/** Quanto falta para o resgate. Crédito vencido não conta como saldo usável. */
export function creditShortfall(price, wallet) {
  const value = Number(price);
  const balance = Number(wallet?.balance);
  if (!Number.isFinite(value) || !Number.isFinite(balance)) return null;
  const usable = wallet.isExpired ? 0 : balance;
  const missing = Math.round((value - usable) * 100) / 100;
  if (missing <= 0) return { enough: true, missing: 0 };
  return { enough: false, missing };
}

function ProductCard({ product, user, authLoading, wallet, onOpen, onLogin }) {
  const available = product.is_available !== false;
  const balanceKnown = Boolean(user) && !authLoading && !wallet?.loading && !wallet?.error;
  const status = available && balanceKnown ? creditShortfall(product.nscredits_price, wallet) : null;
  const soldOut = !available;
  const insufficient = Boolean(status && !status.enough);
  const disabled = soldOut || insufficient;
  const description = displayDescription(product);

  function handleRedeem() {
    if (disabled) return;
    if (!user && !authLoading) {
      onLogin(product);
      return;
    }
    onOpen(product);
  }

  return (
    <Card
      variant="outlined"
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRadius: "16px",
        borderColor: "rgba(255,255,255,0.10)",
        bgcolor: "background.paper",
        overflow: "hidden",
        opacity: available ? 1 : 0.92,
        transition: "transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease",
        "&:hover": {
          transform: "translateY(-4px)",
          borderColor: "rgba(103,194,58,0.55)",
          boxShadow: "0 18px 38px rgba(0,0,0,0.45)",
        },
        "&:hover img": { transform: "scale(1.04)" },
      }}
    >
      <CardActionArea onClick={() => onOpen(product)} sx={{ flex: 1, display: "block" }}>
        <Box sx={{ position: "relative" }}>
          <ProductImage src={product.image_url} alt={product.name} />
          <Box
            sx={{
              position: "absolute",
              zIndex: 2,
              top: 14,
              left: 14,
              right: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 1,
              pointerEvents: "none",
            }}
          >
            <AvailabilityChip isAvailable={available} />
            {product.has_variation && (
              <Chip
                size="small"
                label="Variações"
                sx={{
                  ...CHIP_LABEL_SX,
                  fontWeight: 700,
                  bgcolor: "rgba(0,0,0,0.65)",
                  color: "#fff",
                }}
              />
            )}
          </Box>
        </Box>

        <CardContent sx={{ pb: 1.5 }}>
          <Stack spacing={1}>
            {(product.brand || product.reference) && (
              <Typography
                variant="caption"
                sx={{ color: "rgba(255,255,255,0.5)", letterSpacing: 1, fontWeight: 700 }}
              >
                {[product.brand, product.reference].filter(Boolean).join(" · ").toUpperCase()}
              </Typography>
            )}

            <Typography
              sx={{
                fontWeight: 900,
                fontSize: 17,
                lineHeight: 1.3,
                minHeight: 44,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {product.name || `Produto ${product.tray_product_id}`}
            </Typography>

            {description && (
              <Typography
                variant="body2"
                sx={{
                  color: "rgba(255,255,255,0.6)",
                  minHeight: 40,
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {description}
              </Typography>
            )}

            <Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />

            <Stack spacing={0.25}>
              <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>
                VALOR EM NSCRÉDITOS
              </Typography>
              <Typography sx={{ fontWeight: 900, fontSize: 26, color: "secondary.main", lineHeight: 1.15 }}>
                {formatNsCredits(product.nscredits_price)}
              </Typography>
              {status && (
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 800, color: status.enough ? "primary.main" : "warning.main", pt: 0.5 }}
                >
                  {status.enough
                    ? "Você tem créditos suficientes"
                    : `Faltam ${formatNsCredits(status.missing)} NSCréditos`}
                </Typography>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>

      <Box sx={{ px: 2, pb: 2 }}>
        <Button
          fullWidth
          variant="contained"
          disabled={disabled}
          onClick={handleRedeem}
          sx={{
            bgcolor: "primary.main",
            color: "#0E0E0E",
            fontWeight: 900,
            borderRadius: 999,
            py: 1.1,
            letterSpacing: 0.5,
            "&:hover": { bgcolor: "#7CFF6B" },
            "&.Mui-disabled": {
              bgcolor: "rgba(255,255,255,0.14)",
              color: "rgba(255,255,255,0.45)",
            },
          }}
        >
          {soldOut ? "Esgotado" : "Resgatar"}
        </Button>
      </Box>
    </Card>
  );
}

function ProductSkeleton() {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3, borderColor: "rgba(255,255,255,0.08)" }}>
      <Skeleton variant="rectangular" sx={{ pt: "78%" }} />
      <CardContent>
        <Stack spacing={1}>
          <Skeleton width="40%" height={14} />
          <Skeleton width="90%" height={22} />
          <Skeleton width="70%" height={18} />
          <Skeleton width="50%" height={32} />
        </Stack>
      </CardContent>
    </Card>
  );
}

const HOW_IT_WORKS_STEPS = [
  "Escolha o prêmio e confira o valor em NSCréditos.",
  "Resgate com o seu saldo: o pagamento é feito 100% com seus créditos, sem pagar nada em dinheiro.",
  "Receba em casa: o pedido vai direto para a nossa equipe, que faz o envio com acompanhamento até a entrega.",
];

function HowItWorks() {
  return (
    <Paper
      variant="outlined"
      aria-label="Como funciona a Loja de Prêmios"
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: "16px",
        borderColor: "rgba(255,255,255,0.10)",
        background: "linear-gradient(120deg, rgba(103,194,58,0.08), rgba(255,193,7,0.04))",
      }}
    >
      <Stack spacing={1.5}>
        <Typography sx={{ fontWeight: 900, fontSize: { xs: 18, md: 22 } }}>
          Como funciona a Loja de Prêmios
        </Typography>
        <Typography sx={{ color: "rgba(255,255,255,0.78)", fontSize: { xs: 15, md: 16 } }}>
          Cada participação nos sorteios vira NSCréditos na sua conta. Aqui você troca esses créditos por prêmios selecionados pela New Store.
        </Typography>
        <Box component="ol" sx={{ m: 0, pl: 2.5, display: "grid", gap: 1 }}>
          {HOW_IT_WORKS_STEPS.map((step) => (
            <Typography component="li" key={step} sx={{ color: "rgba(255,255,255,0.88)" }}>
              {step}
            </Typography>
          ))}
        </Box>
        <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.62)" }}>
          Na Loja de Prêmios não se aplica a tabela de utilização do Cartão Presente: o valor de cada prêmio é fechado.
        </Typography>
      </Stack>
    </Paper>
  );
}

const FAQ = [
  {
    question: "De onde vêm os NSCréditos?",
    answer: "Do valor de cada participação nos sorteios da New Store.",
  },
  {
    question: "Os créditos vencem?",
    answer: "Têm validade de 6 meses, renovada automaticamente a cada nova participação.",
  },
  {
    question: "Como acompanho meu prêmio?",
    answer: "Após o resgate, o pedido segue para a nossa equipe e você recebe o código de rastreio para acompanhar até a entrega.",
  },
];

function FaqSection() {
  return (
    <Box
      sx={{
        display: "grid",
        gap: { xs: 2, md: 3 },
        gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
      }}
    >
      {FAQ.map(({ question, answer }) => (
        <Paper
          key={question}
          variant="outlined"
          sx={{
            p: { xs: 2, md: 3 },
            borderRadius: "16px",
            borderColor: "rgba(255,255,255,0.08)",
          }}
        >
          <Stack spacing={1}>
            <Typography sx={{ fontWeight: 900, fontSize: 17 }}>{question}</Typography>
            <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.68)" }}>
              {answer}
            </Typography>
          </Stack>
        </Paper>
      ))}
    </Box>
  );
}

function LojaConteudo() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState("");
  const [paging, setPaging] = React.useState(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await listPublicProducts();
      setItems(Array.isArray(payload?.items) ? payload.items : []);
      setPaging(payload?.paging || null);
    } catch (e) {
      setItems([]);
      setPaging(null);
      setError(describeApiError(e, "Não foi possível carregar a loja agora."));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = React.useCallback(async () => {
    if (!paging || paging.page >= paging.pages) return;
    setLoadingMore(true);
    try {
      const payload = await listPublicProducts({ page: paging.page + 1, limit: paging.limit });
      setItems((current) => [...current, ...(Array.isArray(payload?.items) ? payload.items : [])]);
      setPaging(payload?.paging || null);
    } catch (e) {
      setError(describeApiError(e, "Não foi possível carregar mais prêmios agora."));
    } finally {
      setLoadingMore(false);
    }
  }, [paging]);

  React.useEffect(() => {
    load();
  }, [load]);

  const hasMore = Boolean(paging && paging.page < paging.pages);

  // A carteira e o carrinho vivem no LojaShell.
  const wallet = useStoreWallet();

  return (
        <Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>
          <Stack spacing={{ xs: 3, md: 4 }}>
            <StoreProfileHeader
              user={user}
              loading={authLoading}
              wallet={wallet}
            />

            <Stack spacing={2}>
              <Typography
                sx={{
                  fontWeight: 900,
                  fontSize: { xs: 30, md: 44 },
                  lineHeight: 1.1,
                  background: "linear-gradient(90deg, #67C23A, #FFC107)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Loja de Prêmios
              </Typography>
              <HowItWorks />
            </Stack>

            {error && (
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={load}>
                    Tentar de novo
                  </Button>
                }
              >
                {error}
              </Alert>
            )}

            {loading ? (
              <Box
                sx={{
                  display: "grid",
                  gap: { xs: 2, md: 3 },
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                }}
              >
                {[0, 1, 2].map((k) => (
                  <ProductSkeleton key={k} />
                ))}
              </Box>
            ) : items.length === 0 && !error ? (
              <Paper
                variant="outlined"
                sx={{ p: { xs: 4, md: 6 }, borderRadius: 3, textAlign: "center", borderColor: "rgba(255,255,255,0.08)" }}
              >
                <Stack spacing={1} alignItems="center">
                  <RedeemRoundedIcon sx={{ fontSize: 48, color: "rgba(255,255,255,0.25)" }} />
                  <Typography sx={{ fontWeight: 900, fontSize: 20 }}>
                    Nenhum prêmio disponível no momento.
                  </Typography>
                  <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.6)" }}>
                    Novos produtos aparecem aqui assim que forem publicados.
                  </Typography>
                </Stack>
              </Paper>
            ) : (
              <Box
                sx={{
                  display: "grid",
                  gap: { xs: 2, md: 3 },
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                }}
              >
                {items.map((product) => (
                  <ProductCard
                    key={product.tray_product_id}
                    product={product}
                    user={user}
                    authLoading={authLoading}
                    wallet={wallet}
                    onOpen={(p) => navigate(`/loja/produto/${p.tray_product_id}`)}
                    onLogin={(p) =>
                      navigate("/login", {
                        state: { from: { pathname: `/loja/produto/${p.tray_product_id}` } },
                      })
                    }
                  />
                ))}
              </Box>
            )}

            {hasMore && (
              <Stack alignItems="center">
                <Button
                  variant="outlined"
                  onClick={loadMore}
                  disabled={loadingMore}
                  sx={{ borderRadius: 999, px: 4, fontWeight: 800 }}
                >
                  {loadingMore ? "CARREGANDO…" : "CARREGAR MAIS"}
                </Button>
              </Stack>
            )}

            <Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />

            <FaqSection />
          </Stack>
        </Container>

  );
}

export default function LojaPage() {
  return (
    <LojaShell>
      <LojaConteudo />
    </LojaShell>
  );
}
