import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => jest.fn(),
    Link: ({ children, to }) => <a href={to}>{children}</a>,
  }),
  { virtual: true }
);
jest.mock("./authContext", () => ({ useAuth: () => ({ logout: jest.fn() }) }));

import AdminPromocional from "./AdminPromocional";

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

const DRAW = { id: 1, name: "Cartão Dourado", prize: null, description: null, number_count: 100, status: "active", taken_count: 0 };

function installFetch() {
  global.fetch = jest.fn(async (url, init = {}) => {
    const u = String(url);
    const method = init.method || "GET";
    if (u.includes("/customers/search")) {
      return ok({
        ok: true,
        customers: [{ id: 77, name: "João Pedro Silva", email: "jp@x.com", phone: "11999990000", cpf: "12345678909" }],
      });
    }
    if (u.endsWith("/api/admin/promo-draws") && method === "GET") return ok({ ok: true, draws: [DRAW] });
    if (u.endsWith("/api/admin/promo-draws/1") && method === "GET") return ok({ ok: true, draw: DRAW, entries: [] });
    if (u.endsWith("/entries") && method === "POST") return ok({ ok: true, entry: { id: 9, n: 35 } });
    return ok({ ok: true });
  });
}

const callsTo = (fragment) => global.fetch.mock.calls.filter(([url]) => String(url).includes(fragment));

afterEach(() => jest.restoreAllMocks());

test("busca clientes enquanto digita, preenche o formulario e salva vinculado ao cadastro", async () => {
  installFetch();
  render(<AdminPromocional />);

  fireEvent.click(await screen.findByRole("button", { name: /ADICIONAR CLIENTE/ }));
  const dialog = await screen.findByRole("dialog");

  const nameInput = within(dialog).getByLabelText(/Nome do cliente/);
  fireEvent.change(nameInput, { target: { value: "joa" } });

  await waitFor(() => expect(callsTo("/customers/search").length).toBe(1), { timeout: 2000 });
  expect(String(callsTo("/customers/search")[0][0])).toContain("q=joa");

  fireEvent.click(await screen.findByText("João Pedro Silva"));

  await waitFor(() => expect(within(dialog).getByLabelText(/E-mail/)).toHaveValue("jp@x.com"));
  expect(within(dialog).getByLabelText(/Telefone/)).toHaveValue("11999990000");
  expect(within(dialog).getByLabelText(/CPF/)).toHaveValue("12345678909");
  expect(within(dialog).getByText(/Vinculado ao cadastro #77/)).toBeInTheDocument();

  fireEvent.change(within(dialog).getByLabelText(/^Número/), { target: { value: "35" } });
  fireEvent.click(within(dialog).getByRole("button", { name: /SALVAR/ }));

  await waitFor(() => expect(callsTo("/entries").length).toBe(1));
  const body = JSON.parse(callsTo("/entries")[0][1].body);
  expect(body).toMatchObject({ n: 35, user_id: 77, customer_name: "João Pedro Silva", email: "jp@x.com" });
});

test("digitar manualmente depois de escolher desfaz o vinculo; termo curto nao busca", async () => {
  installFetch();
  render(<AdminPromocional />);

  fireEvent.click(await screen.findByRole("button", { name: /ADICIONAR CLIENTE/ }));
  const dialog = await screen.findByRole("dialog");
  const nameInput = within(dialog).getByLabelText(/Nome do cliente/);

  fireEvent.change(nameInput, { target: { value: "j" } });
  await new Promise((r) => setTimeout(r, 400));
  expect(callsTo("/customers/search").length).toBe(0);

  fireEvent.change(nameInput, { target: { value: "joa" } });
  fireEvent.click(await screen.findByText("João Pedro Silva"));
  await within(dialog).findByText(/Vinculado ao cadastro #77/);

  fireEvent.change(within(dialog).getByLabelText(/Nome do cliente/), { target: { value: "Outra Pessoa" } });
  await waitFor(() => expect(within(dialog).queryByText(/Vinculado ao cadastro/)).toBeNull());
});

test("remover cliente da grade exige motivo e chama a API de remocao", async () => {
  global.fetch = jest.fn(async (url, init = {}) => {
    const u = String(url);
    const method = init.method || "GET";
    const E = { id: 9, n: 35, customer_name: "Ana Souza", email: "a@x.com", phone: null, cpf: null, notes: null, user_id: null };
    if (u.endsWith("/api/admin/promo-draws") && method === "GET") return ok({ ok: true, draws: [DRAW] });
    if (u.endsWith("/api/admin/promo-draws/1") && method === "GET") return ok({ ok: true, draw: DRAW, entries: [E], removals: [] });
    if (u.endsWith("/entries/9/remove")) return ok({ ok: true, n: 35 });
    return ok({ ok: true });
  });
  render(<AdminPromocional />);
  const combo = await screen.findByLabelText(/Cliente \(número ou nome\)/);
  fireEvent.mouseDown(combo);
  fireEvent.click(await screen.findByText("35 — Ana Souza"));
  fireEvent.click(await screen.findByRole("button", { name: "Remover Ana Souza" }));
  const dialog = await screen.findByRole("dialog");
  const confirm = within(dialog).getByRole("button", { name: "REMOVER" });
  expect(confirm).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/Motivo da remoção/), { target: { value: "enviado por engano" } });
  fireEvent.click(confirm);
  await waitFor(() => expect(callsTo("/entries/9/remove").length).toBe(1));
  expect(JSON.parse(callsTo("/entries/9/remove")[0][1].body)).toEqual({ reason: "enviado por engano" });
});

test("na tela do cliente (editar) da para retirar o numero informando o motivo", async () => {
  const E = { id: 9, n: 4, customer_name: "Bernardo Almeida", email: null, phone: null, cpf: null, notes: "Cartão dourado Nº 004", user_id: null };
  global.fetch = jest.fn(async (url, init = {}) => {
    const u = String(url);
    const method = init.method || "GET";
    if (u.endsWith("/api/admin/promo-draws") && method === "GET") return ok({ ok: true, draws: [DRAW] });
    if (u.endsWith("/api/admin/promo-draws/1") && method === "GET") return ok({ ok: true, draw: DRAW, entries: [E], removals: [] });
    if (u.endsWith("/entries/9/remove")) return ok({ ok: true, n: 4 });
    return ok({ ok: true });
  });
  render(<AdminPromocional />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar Bernardo Almeida" }).catch(async () => {
    const combo = await screen.findByLabelText(/Cliente \(número ou nome\)/);
    fireEvent.mouseDown(combo);
    fireEvent.click(await screen.findByText("04 — Bernardo Almeida"));
    return screen.findByRole("button", { name: "Editar Bernardo Almeida" });
  }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Editar cliente")).toBeInTheDocument();
  const btn = within(dialog).getByRole("button", { name: "RETIRAR NÚMERO" });
  expect(btn).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/Motivo da retirada/), { target: { value: "cartão duplicado" } });
  fireEvent.click(btn);
  await waitFor(() => expect(callsTo("/entries/9/remove").length).toBe(1));
  expect(JSON.parse(callsTo("/entries/9/remove")[0][1].body)).toEqual({ reason: "cartão duplicado" });
});
