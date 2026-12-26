"use strict";

const counter = document.querySelector("output b");
const reset = document.querySelector(".meter button");
let count = 0;

function setCount(value) {
  count = value;
  counter.textContent = count.toLocaleString("ja-JP");
  reset.disabled = !count;
}

reset.addEventListener("click", () => setCount(0));
document.querySelector(".play").hidden = false;

for (const toy of document.querySelectorAll(".toy")) {
  toy.disabled = false;
  let release;
  let bubble;
  const press = () => {
    clearTimeout(release);
    toy.classList.add("pressed");
  };
  const lift = () => {
    clearTimeout(release);
    release = setTimeout(() => toy.classList.remove("pressed"), 85);
  };
  toy.addEventListener("pointerdown", (event) => {
    if (event.button === 0 && event.isPrimary) {
      toy.setPointerCapture(event.pointerId);
      press();
    }
  });
  toy.addEventListener("lostpointercapture", lift);
  toy.addEventListener("keydown", (event) => {
    if (event.key === " " || event.key === "Enter") {
      if (event.repeat) event.preventDefault();
      else press();
    }
  });
  toy.addEventListener("blur", lift);
  toy.addEventListener("click", () => {
    press();
    lift();
    setCount(count + 1);
    bubble?.remove();
    const pop = document.createElement("span");
    pop.className = "pop";
    pop.setAttribute("aria-hidden", "true");
    pop.textContent = "カチッ！";
    toy.append(pop);
    bubble = pop;
    setTimeout(() => pop.remove(), 520);
  });
}

const dialog = document.querySelector("dialog");
const figure = document.querySelector("#enlarged");
const caption = document.querySelector("#photo-title");
for (const photo of document.querySelectorAll(".photo")) {
  photo.disabled = false;
  photo.addEventListener("click", () => {
    const image = photo.querySelector("img").cloneNode();
    caption.textContent = image.alt;
    image.alt = "";
    image.loading = "eager";
    figure.replaceChildren(image, caption);
    dialog.showModal();
  });
}
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
