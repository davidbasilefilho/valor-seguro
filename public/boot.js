// Roda antes da primeira pintura: põe o tema certo e leva quem já usa o app direto ao painel.
(() => {
  try {
    const theme = localStorage.getItem("vs:tema");
    if (theme === "dark" || (!theme && matchMedia("(prefers-color-scheme: dark)").matches))
      document.documentElement.classList.add("dark");
    if (location.pathname === "/" && !location.hash && localStorage.getItem("vs:sessao")) location.replace("/painel");
  } catch {
    // Sem armazenamento, segue com o tema claro.
  }
})();
