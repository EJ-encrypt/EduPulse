export function saveToken(token: string) {
  localStorage.setItem(
    "accessToken",
    token,
  );
}


export function getToken() {
  return localStorage.getItem(
    "accessToken",
  );
}


export function removeToken() {
  localStorage.removeItem(
    "accessToken",
  );
}