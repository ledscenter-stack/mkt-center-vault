document.querySelectorAll("[data-reveal]").forEach((button) => {
  button.addEventListener("click", async () => {
    const item = button.closest(".cred");
    const id = item?.dataset.id;
    const token = document.querySelector('input[name="_csrf"]')?.value;
    if (!id || !token) return;
    const response = await fetch("/credenciais/" + id + "/revelar", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ _csrf: token }),
    });
    const data = await response.json();
    const slot = item.querySelector(".secret");
    slot.hidden = false;
    slot.textContent = data.ok ? data.secret || "Sem senha cadastrada" : data.message;
    const copy = item.querySelector("[data-copy]");
    if (data.ok && data.secret && copy) {
      copy.hidden = false;
      copy.onclick = () => navigator.clipboard.writeText(data.secret);
    }
    setTimeout(() => { slot.hidden = true; slot.textContent = ""; }, 20000);
  });
});
