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

test("lista os numeros do cliente no sorteio com origem e estorno", async () => {
  const calls = setup();
  render(<UserDrawNumbers userId={540} drawId="157" />);
  expect(await screen.findByText("91")).toBeInTheDocument();
  expect(calls[0].url).toContain("/admin/users/540/numbers?draw_id=157");
  expect(screen.getAllByText("Cortesia (sem crédito)")).toHaveLength(2);
  expect(screen.getByText(/55,00/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Remover número 91" })).toBeEnabled();
});

test("remover exige motivo, confirma e chama a API; depois recarrega e avisa", async () => {
  const calls = setup();
  const notify = jest.fn();
  const onRemoved = jest.fn();
  render(<UserDrawNumbers userId={540} drawId="157" notify={notify} onRemoved={onRemoved} />);

  fireEvent.click(await screen.findByRole("button", { name: "Remover número 91" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/só libera o número/)).toBeInTheDocument();

  const confirm = within(dialog).getByRole("button", { name: "Remover número" });
  expect(confirm).toBeDisabled(); // motivo obrigatório

  fireEvent.change(within(dialog).getByLabelText(/Motivo da remoção/), { target: { value: "atribuído por engano" } });
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);

  await waitFor(() => expect(onRemoved).toHaveBeenCalled());
  const post = calls.find((c) => c.url.includes("/remove-number"));
  expect(post.url).toContain("/admin/users/540/remove-number");
  expect(post.init.method).toBe("POST");
  expect(JSON.parse(post.init.body)).toEqual({ draw_id: 157, n: 91, reason: "atribuído por engano" });
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({ sev: "success", msg: expect.stringContaining("liberado") }));
  // recarregou a lista depois da remocao
  expect(calls.filter((c) => c.url.includes("/numbers?draw_id=")).length).toBeGreaterThanOrEqual(2);
});

test("numero com credito mostra o valor que sera estornado", async () => {
  setup();
  render(<UserDrawNumbers userId={540} drawId="157" />);
  fireEvent.click(await screen.findByRole("button", { name: "Remover número 10" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/serão estornados do saldo/)).toBeInTheDocument();
  expect(within(dialog).getByText(/55,00/)).toBeInTheDocument();
});

test("erro do backend (saldo insuficiente) aparece no dialogo e nao fecha", async () => {
  setup({ remove: () => json({ error: "insufficient_balance", message: "O cliente não tem saldo suficiente para o estorno." }, false, 409) });
  render(<UserDrawNumbers userId={540} drawId="157" />);
  fireEvent.click(await screen.findByRole("button", { name: "Remover número 10" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/Motivo da remoção/), { target: { value: "teste de erro" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Remover número" }));
  expect(await within(dialog).findByText(/não tem saldo suficiente/)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("sorteio fechado desabilita a remocao", async () => {
  setup({ list: { ...LIST, draw: { id: 157, status: "closed" } } });
  render(<UserDrawNumbers userId={540} drawId="157" />);
  expect(await screen.findByText(/Só é possível remover números de um sorteio em andamento/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Remover número 91" })).toBeDisabled();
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
  expect(screen.getByText("duplicado")).toBeInTheDocument();
  expect(screen.getByText("Felipe")).toBeInTheDocument();
});
