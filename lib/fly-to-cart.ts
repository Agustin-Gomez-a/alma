export function triggerFlyToCart(sourceEl: HTMLElement | null, cartBtnEl: HTMLElement | null) {
  if (typeof window === "undefined" || !sourceEl || !cartBtnEl) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const start = sourceEl.getBoundingClientRect();
  const end = cartBtnEl.getBoundingClientRect();

  const spark = document.createElement("span");
  spark.className = "fly-cart-spark";
  const startX = start.left + start.width / 2;
  const startY = start.top + start.height / 2;
  const endX = end.left + end.width / 2;
  const endY = end.top + end.height / 2;

  spark.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(1)`;
  document.body.appendChild(spark);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      spark.style.transform = `translate3d(${endX}px, ${endY}px, 0) scale(0.45)`;
      spark.style.opacity = "0.2";
    });
  });

  window.setTimeout(() => {
    spark.remove();
    cartBtnEl.classList.remove("is-cart-pulsing");
    void cartBtnEl.offsetWidth;
    cartBtnEl.classList.add("is-cart-pulsing");
    window.setTimeout(() => {
      cartBtnEl.classList.remove("is-cart-pulsing");
    }, 450);
  }, 520);
}
