"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

function debtBody(formData: FormData) {
  return {
    name: field(formData, "name"),
    creditor: field(formData, "creditor"),
    amount: moneyField(formData, "amount"),
    startDate: field(formData, "startDate"),
  };
}

export async function createDebtAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/debts", "POST", debtBody(formData));
}

export async function updateDebtAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/debts", formData), "PATCH", debtBody(formData));
}

export async function deleteDebtAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/debts", formData), "DELETE");
}

/** O campo "id" é a dívida. Sem conta, o pagamento só abate a dívida. */
export async function payDebtAction(_prev: FormState, formData: FormData) {
  const debt = resourcePath("/v1/debts", formData);
  return mutate(debt && `${debt}/payments`, "POST", {
    amount: moneyField(formData, "amount"),
    date: field(formData, "date"),
    accountId: field(formData, "accountId") || null,
  });
}

/** O campo "id" é o pagamento e "debtId" é a dívida dele. */
export async function deleteDebtPaymentAction(_prev: FormState, formData: FormData) {
  const debt = /^[0-9a-f-]{36}$/i.test(field(formData, "debtId")) ? `/v1/debts/${field(formData, "debtId")}` : null;
  return mutate(debt && resourcePath(`${debt}/payments`, formData), "DELETE");
}
