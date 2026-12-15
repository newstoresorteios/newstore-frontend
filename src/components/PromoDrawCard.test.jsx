import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PromoDrawCard from "./PromoDrawCard";

const DRAW = {
  id: 1,
  name: "Clientes VIP",
  prize: "Relógio",
  description: "Cada cartão dourado vale um número.",
  number_count: 4,
  taken_count: 1,
  numbers: [
    { n: 0, status: "free", initials: null },
    { n: 1, status: "taken", initials: "ML" },
    { n: 2, status: "free", initials: null },
    { n: 3, status: "free", initials: null },
  ],
};

afterEach(() => {
  jest.restoreAllMocks();
});

function mockFetch(payload, ok = true) {
  global.fetch = jest.fn().mockResolvedValue({ ok, json: async () => payload });
}

test("não renderiza nada quando não há sorteio promocional ativo", async () => {
  mockFetch({ ok: true, draws: [] });
  const { container } = render(<PromoDrawCard apiBase="http://api" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  expect(global.fetch.mock.calls[0][0]).toBe("http://api/api/promo-draws/landing");
  expect(container.firstChild).toBeNull();
});

test("não quebra a landing se a API falhar", async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
  const { container } = render(<PromoDrawCard apiBase="http://api" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  expect(container.firstChild).toBeNull();
});

test("card começa recolhido e expande a grade sem navegar, sem permitir compra", async () => {
  mockFetch({ ok: true, draws: [DRAW] });
  render(<PromoDrawCard apiBase="http://api" />);

  const toggle = await screen.findByRole("button", { name: /Clientes VIP/ });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("grid")).toBeNull();
  // só o título (definido pelo admin): sem subtítulos nem contador
  expect(screen.queryByText(/Sorteio exclusivo/)).toBeNull();
  expect(screen.queryByText(/Relógio/)).toBeNull();
  expect(screen.queryByText(/1\/4/)).toBeNull();

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(screen.getAllByRole("gridcell")).toHaveLength(4);
  expect(screen.getByText("ML")).toBeInTheDocument();
  expect(screen.getByText("Cada cartão dourado vale um número.")).toBeInTheDocument();
  expect(screen.getByText("O que é isso?")).toBeInTheDocument();
  expect(screen.getByAltText(/Cartão dourado da edição de 10 anos/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /continuar|comprar/i })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});
