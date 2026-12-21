const token = document.querySelector('meta[name="csrf"]')?.content;
const VISIBLE_MS = 20000;

document.querySelectorAll("[data-reveal]").forEach((button) => {
  const item = button.closest(".cred");
  const slot = item.querySelector(".secret");
  const copy = item.querySelector("[data-copy]");
  let secret = "";
  let timer;

  const setOpen = (open) => {
    button.setAttribute("aria-pressed", String(open));
    button.title = open ? "Ocultar senha" : "Ver senha";
    button.setAttribute("aria-label", button.title);
  };

  const hide = () => {
    clearTimeout(timer);
    secret = "";
    slot.hidden = true;
    slot.textContent = "";
    copy.hidden = true;
    copy.textContent = "Copiar";
    setOpen(false);
  };

  button.addEventListener("click", async () => {
    if (!slot.hidden) return hide();
    button.disabled = true;
    try {
      const response = await fetch("/credenciais/" + item.dataset.id + "/revelar", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({ _csrf: token }),
      });
      const data = await response.json();
      secret = data.ok ? data.secret || "" : "";
      slot.textContent = data.ok ? secret || "Sem senha cadastrada" : data.message;
    } catch {
      slot.textContent = "Não foi possível abrir a senha. Atualize a página e tente de novo.";
    }
    button.disabled = false;
    slot.hidden = false;
    copy.hidden = !secret;
    setOpen(true);
    timer = setTimeout(hide, VISIBLE_MS);
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(secret);
      copy.textContent = "Copiada";
    } catch {
      copy.textContent = "Não copiou";
    }
  });
});

const menu = document.querySelector(".menu");
document.addEventListener("click", (event) => {
  if (menu?.open && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.open) { menu.open = false; menu.querySelector("summary").focus(); }
});
