"use server";

import type { FormState } from "@/types/finance";
import { decimalField, field, moneyField, mutate, resourcePath } from "@/lib/mutation";

const optional = (value: string) => value || null;

function accountBody(formData: FormData) {
  return { name: field(formData, "name"), institution: optional(field(formData, "institution")) };
}

export async function createInvestmentAccountAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/investments", "POST", accountBody(formData));
}

export async function updateInvestmentAccountAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investments", formData), "PATCH", accountBody(formData));
}

export async function deleteInvestmentAccountAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investments", formData), "DELETE");
}

/** O campo "accountId" é a conta de investimento do ativo novo. */
export async function createAssetAction(_prev: FormState, formData: FormData) {
  const account = /^[0-9a-f-]{36}$/i.test(field(formData, "accountId"))
    ? `/v1/investments/${field(formData, "accountId")}/assets`
    : null;
  return mutate(account, "POST", {
    name: field(formData, "name"),
    kind: field(formData, "kind"),
    price: optional(decimalField(formData, "price")),
  });
}

export async function updateAssetAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investment-assets", formData), "PATCH", {
    name: field(formData, "name"),
    kind: field(formData, "kind"),
  });
}

export async function updatePriceAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investment-assets", formData), "PATCH", { price: decimalField(formData, "price") });
}

export async function updateValueAction(_prev: FormState, formData: FormData) {
  const asset = resourcePath("/v1/investment-assets", formData);
  return mutate(asset && `${asset}/value`, "POST", {
    value: moneyField(formData, "value"),
    date: field(formData, "date"),
  });
}

export async function deleteAssetAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investment-assets", formData), "DELETE");
}

/** O campo "id" é o ativo. Campos que não se aplicam ao tipo de movimentação vão vazios. */
export async function addMovementAction(_prev: FormState, formData: FormData) {
  const asset = resourcePath("/v1/investment-assets", formData);
  return mutate(asset && `${asset}/movements`, "POST", {
    type: field(formData, "type"),
    date: field(formData, "date"),
    quantity: optional(decimalField(formData, "quantity")),
    unitPrice: optional(decimalField(formData, "unitPrice")),
    fees: optional(moneyField(formData, "fees")),
    amount: optional(moneyField(formData, "amount")),
    cashAccountId: optional(field(formData, "cashAccountId")),
    note: optional(field(formData, "note")),
  });
}

export async function deleteMovementAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/investment-movements", formData), "DELETE");
}
