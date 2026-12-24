/**
 * False once someone has left for another page, even while that page still loads. Changing
 * the address then would bring them back.
 */
export const stillAt = (path: string) => window.location.pathname === path;
