const token = document.querySelector('meta[name="csrf"]')?.content;
const VISIBLE_MS = 20000;
const MASK = "••••••••••";

// Reduz a letra até a senha caber inteira em uma linha.
const fit = (slot) => {
  slot.style.fontSize = "";
  let size = parseFloat(getComputedStyle(slot).fontSize);
  while (slot.scrollWidth > slot.clientWidth && size > 9) slot.style.fontSize = (size -= 0.5) + "px";
};

document.querySelectorAll("[data-reveal]").forEach((button) => {
  const item = button.closest(".cred");
  const slot = item.querySelector(".secret");
  const copy = item.querySelector("[data-copy]");
  let secret = "";
  let open = false;
  let timer;

  const label = (element, text) => {
    element.title = text;
    element.setAttribute("aria-label", text);
  };

  const show = (text, isSecret) => {
    open = text !== null;
    slot.textContent = open ? text : MASK;
    slot.classList.toggle("on", open && isSecret);
    slot.classList.toggle("message", open && !isSecret);
    copy.hidden = !(open && isSecret);
    copy.classList.remove("copied");
    label(copy, "Copiar senha");
    button.setAttribute("aria-pressed", String(open));
    label(button, open ? "Ocultar senha" : "Ver senha");
    slot.style.fontSize = "";
    if (open && isSecret) fit(slot);
  };

  const hide = () => {
    clearTimeout(timer);
    secret = "";
    show(null, false);
  };

  button.addEventListener("click", async () => {
    if (open) return hide();
    button.disabled = true;
    try {
      const response = await fetch("/credenciais/" + item.dataset.id + "/revelar", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({ _csrf: token }),
      });
      const data = await response.json();
      secret = data.ok ? data.secret || "" : "";
      show(data.ok ? secret || "Sem senha cadastrada" : data.message, secret !== "");
    } catch {
      show("Não abriu. Atualize a página e tente de novo.", false);
    }
    button.disabled = false;
    timer = setTimeout(hide, VISIBLE_MS);
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(secret);
      copy.classList.add("copied");
      label(copy, "Senha copiada");
    } catch {
      label(copy, "Não foi possível copiar");
    }
  });

  window.addEventListener("resize", () => { if (secret) fit(slot); });
});

const menu = document.querySelector(".menu");
document.addEventListener("click", (event) => {
  if (menu?.open && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.open) { menu.open = false; menu.querySelector("summary").focus(); }
});
