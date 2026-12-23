/** True on phones/tablets and narrow screens, where marker editing is off. */
export const isMobile =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  ) ||
  "ontouchstart" in window ||
  window.innerWidth <= 768;
