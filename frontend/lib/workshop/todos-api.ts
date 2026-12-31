import { apiFetch } from "@/lib/api";
import type { ListTodosResponse, TodoRow } from "./config";

export type { TodoRow, ListTodosResponse } from "./config";

export function listTodos(limit = 20): Promise<ListTodosResponse> {
  return apiFetch(`/api/v1/todos/?limit=${limit}`);
}

export function createTodo(name: string): Promise<TodoRow> {
  return apiFetch("/api/v1/todos/", { method: "POST", body: JSON.stringify({ name }) });
}

export function updateTodo(id: string, name: string): Promise<TodoRow> {
  return apiFetch(`/api/v1/todos/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export function deleteTodo(id: string): Promise<void> {
  return apiFetch(`/api/v1/todos/${encodeURIComponent(id)}`, { method: "DELETE" });
}
