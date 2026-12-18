import axios from "axios";

import {
  getToken,
  saveToken,
  removeToken,
} from "./auth";


const api = axios.create({

  baseURL:
    process.env.NEXT_PUBLIC_API_URL,

  withCredentials: true,

  headers: {

    "Content-Type":
      "application/json",

  },

});



api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token =
      getToken();

    if (token) {
      config.headers.set(
        "Authorization",
        `Bearer ${token}`,
      );
    }
  }

  return config;
});



let refreshPromise: Promise<string | null> | null = null;

function requestIsExemptFromRefresh(url?: string) {
  return (
    !url ||
    url.includes("/auth/login") ||
    url.includes("/auth/refresh")
  );
}

function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/auth/refresh")
      .then((response) => {
        const newToken: string =
          response.data.accessToken;

        saveToken(newToken);

        return newToken;
      })
      .catch(() => {
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const isUnauthorized =
      error.response?.status === 401;

    if (
      !isUnauthorized ||
      !originalRequest ||
      originalRequest._retry ||
      requestIsExemptFromRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const newToken =
      await refreshAccessToken();

    if (!newToken) {
      removeToken();

      if (typeof window !== "undefined") {
        // A full page load on purpose: it clears all in-memory state after sign-out.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
      }

      return Promise.reject(error);
    }

    originalRequest.headers = originalRequest.headers ?? {};
    originalRequest.headers.set(
      "Authorization",
      `Bearer ${newToken}`,
    );

    return api(originalRequest);
  },
);



export default api;
