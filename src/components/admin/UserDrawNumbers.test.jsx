import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import UserDrawNumbers from "./UserDrawNumbers";

const json = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });

const LIST = {
  ok: true,
  draw: { id: 157, status: "open" },
  numbers: [
    { n: 88, payment_id: "a", kind: "courtesy", kind_label: "Cortesia (sem crédito)", refund_cents: 0, assigned_at: "2026-12-18T12:00:00Z" },
    { n: 91, payment_id: "a", kind: "courtesy", kind_label: "Cortesia (sem crédito)", refund_cents: 0, assigned_at: "2026-12-18T12:00:00Z" },
    { n: 10, payment_id: "b", kind: "admin_credit", kind_label: "Atribuído pelo admin", refund_cents: 5500, assigned_at: "2026-12-18T12:05:00Z" },
  ],
  removals: [],
};

function setup(overrides = {}) {
  const calls = [];
  global.fetch = jest.fn(async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/remove-number")) {
      return overrides.remove ? overrides.remove() : json({ ok: true, n: 91, refund_cents: 0, balance_after_cents: 0, user_id: 540 });
    }
    return json(overrides.list || LIST);
  });
  return calls;
}

afterEach(() => jest.restoreAllMocks());

async function pick(label) {
  const combo = await screen.findByLabelText(/Número do cliente/);
  fireEvent.mouseDown(combo);
  fireEvent.click(await screen.findByText(label));
}

test("lista os numeros do cliente no sorteio e mostra origem e estorno ao escolher", async () => {
  const calls = setup();
  render(<UserDrawNumbers userId={540} drawId="157" />);
  await pick("10 — Atribuído pelo admin");
  expect(calls[0].url).toContain("/admin/users/540/numbers?draw_id=157");
  expect(screen.getByDisplayValue("Atribuído pelo admin")).toBeInTheDocument();
  expect(screen.getByDisplayValue(/55,00/)).toBeInTheDocument();
});

test("retirar exige numero e motivo, confirma e chama a API; depois recarrega e avisa", async () => {
  const calls = setup();
  const notify = jest.fn();
  const onRemoved = jest.fn();
  render(<UserDrawNumbers userId={540} drawId="157" notify={notify} onRemoved={onRemoved} />);

  const btn = await screen.findByRole("button", { name: "RETIRAR NÚMERO" });
  expect(btn).toBeDisabled();
  await pick("91 — Cortesia (sem crédito)");
  expect(btn).toBeDisabled(); // falta o motivo
  fireEvent.change(screen.getByLabelText(/Motivo da retirada/), { target: { value: "atribuído por engano" } });
  expect(btn).toBeEnabled();
  fireEvent.click(btn);

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/atribuído por engano/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar retirada" }));

  await waitFor(() => expect(onRemoved).toHaveBeenCalled());
  const post = calls.find((c) => c.url.includes("/remove-number"));
  expect(JSON.parse(post.init.body)).toEqual({ draw_id: 157, n: 91, reason: "atribuído por engano" });
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({ sev: "success", msg: expect.stringContaining("liberado") }));
  expect(calls.filter((c) => c.url.includes("/numbers?draw_id=")).length).toBeGreaterThanOrEqual(2);
});

test("erro do backend (saldo insuficiente) aparece no dialogo e nao fecha", async () => {
  setup({ remove: () => json({ error: "insufficient_balance", message: "O cliente não tem saldo suficiente para o estorno." }, false, 409) });
  render(<UserDrawNumbers userId={540} drawId="157" />);
  await pick("10 — Atribuído pelo admin");
  fireEvent.change(screen.getByLabelText(/Motivo da retirada/), { target: { value: "teste de erro" } });
  fireEvent.click(screen.getByRole("button", { name: "RETIRAR NÚMERO" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar retirada" }));
  expect(await within(dialog).findByText(/não tem saldo suficiente/)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("sorteio fechado desabilita a retirada", async () => {
  setup({ list: { ...LIST, draw: { id: 157, status: "closed" } } });
  render(<UserDrawNumbers userId={540} drawId="157" />);
  expect(await screen.findByText(/Só é possível remover números de um sorteio em andamento/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "RETIRAR NÚMERO" })).toBeDisabled();
});

test("sem cliente ou sorteio nao consulta a API", () => {
  setup();
  render(<UserDrawNumbers userId={null} drawId="157" />);
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.getByText(/Selecione um cliente/)).toBeInTheDocument();
});

test("mostra o historico de remocoes com motivo e quem removeu", async () => {
  setup({
    list: {
      ...LIST,
      removals: [{ id: 1, n: 5, kind: "courtesy", kind_label: "Cortesia (sem crédito)", reason: "duplicado", refund_cents: 0, removed_by_name: "Felipe", created_at: "2026-12-18T13:00:00Z" }],
    },
  });
  render(<UserDrawNumbers userId={540} drawId="157" />);
  expect(await screen.findByText("Histórico de remoções")).toBeInTheDocument();
  expect(screen.getByText(/Motivo: duplicado/)).toBeInTheDocument();
  expect(screen.getByText(/por Felipe/)).toBeInTheDocument();
});
