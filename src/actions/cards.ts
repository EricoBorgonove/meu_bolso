"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

function cardBody(formData: FormData) {
  return {
    name: field(formData, "name"),
    limit: moneyField(formData, "limit"),
    closingDay: field(formData, "closingDay"),
    dueDay: field(formData, "dueDay"),
  };
}

export async function createCardAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/cards", "POST", cardBody(formData));
}

export async function updateCardAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/cards", formData), "PATCH", cardBody(formData));
}

export async function deleteCardAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/cards", formData), "DELETE");
}

/** O campo "id" é o cartão; o pagamento fica registrado na fatura de "invoiceMonth". */
export async function payInvoiceAction(_prev: FormState, formData: FormData) {
  const card = resourcePath("/v1/cards", formData);
  return mutate(card && `${card}/payments`, "POST", {
    accountId: field(formData, "accountId"),
    invoiceMonth: field(formData, "invoiceMonth"),
    amount: moneyField(formData, "amount"),
    date: field(formData, "date"),
  });
}

/** O campo "id" é o pagamento e "cardId" é o cartão dele. */
export async function deletePaymentAction(_prev: FormState, formData: FormData) {
  const card = /^[0-9a-f-]{36}$/i.test(field(formData, "cardId")) ? `/v1/cards/${field(formData, "cardId")}` : null;
  const payment = card && resourcePath(`${card}/payments`, formData);
  return mutate(payment, "DELETE");
}
