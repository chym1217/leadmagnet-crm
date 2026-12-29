import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Me = { id: number; username: string; name: string };

export const meQueryKey = ["me"];

export const useMe = () => useQuery({ queryKey: meQueryKey, queryFn: () => api.get<Me>("/api/admin/auth/me") });

export const login = (body: { username: string; password: string }) => api.post<Me>("/api/admin/auth/login", body);

export const logout = () => api.post<void>("/api/admin/auth/logout");
