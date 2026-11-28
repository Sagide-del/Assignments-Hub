import { api } from "./axios";
export const productivityApi = {
  get: async (path: string, params?: Record<string, unknown>) =>
    (await api.get("/teacher/" + path, { params })).data,
  save: async (path: string, data: unknown, patch = false) =>
    (await api[patch ? "patch" : "post"]("/teacher/" + path, data)).data,
  remove: async (kind: string, id: string) =>
    (await api.delete("/teacher/productivity/" + kind + "/" + id)).data,
  download: async (
    path: string,
    params?: Record<string, unknown>,
    name = "Teacher-document.pdf",
  ) => {
    const response = await api.get("/teacher/" + path, {
      params,
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
};
