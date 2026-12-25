// Roda antes da primeira pintura: põe o tema certo.
(() => {
  try {
    const theme = localStorage.getItem("vs:tema");
    if (theme === "dark" || (!theme && matchMedia("(prefers-color-scheme: dark)").matches))
      document.documentElement.classList.add("dark");
  } catch {
    // Sem armazenamento, segue com o tema claro.
  }
})();
