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

test("sem sorteio ativo o card continua visivel com o titulo padrao e a grade livre", async () => {
  mockFetch({ ok: true, draws: [] });
  render(<PromoDrawCard apiBase="http://api" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  expect(global.fetch.mock.calls[0][0]).toBe("http://api/api/promo-draws/landing");

  const toggle = await screen.findByRole("button", { name: /PROMOCIONAL/ });
  fireEvent.click(toggle);
  expect(screen.getByText("O que é isso?")).toBeInTheDocument();
  expect(await screen.findAllByRole("gridcell")).toHaveLength(100);
});

test("se a API falhar o card tambem continua visivel", async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
  render(<PromoDrawCard apiBase="http://api" />);
  expect(await screen.findByRole("button", { name: /PROMOCIONAL/ })).toBeInTheDocument();
});

test("card começa expandido, recolhe e expande de novo sem navegar nem permitir compra", async () => {
  mockFetch({ ok: true, draws: [DRAW] });
  render(<PromoDrawCard apiBase="http://api" />);

  const toggle = await screen.findByRole("button", { name: /Clientes VIP/ });
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  // só o título (definido pelo admin): sem subtítulos nem contador
  expect(screen.queryByText(/Sorteio exclusivo/)).toBeNull();
  expect(screen.queryByText(/Relógio/)).toBeNull();
  expect(screen.queryByText(/1\/4/)).toBeNull();

  expect(screen.getAllByRole("gridcell")).toHaveLength(4);

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
  fireEvent.click(toggle);
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(screen.getByText("ML")).toBeInTheDocument();
  expect(screen.getByText("Cada cartão dourado vale um número.")).toBeInTheDocument();
  expect(screen.getByText("O que é isso?")).toBeInTheDocument();
  expect(screen.getByAltText(/Cartão dourado da edição de 10 anos/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /continuar|comprar/i })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});
