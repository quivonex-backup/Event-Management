import { useRef, useState, type MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";

type AnimatedCategoryCardProps = {
  index: number;
  name: string;
  listingCount: number;
  imageSrc: string;
  onSelect: () => void;
};

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function AnimatedCategoryCard({
  index,
  name,
  listingCount,
  imageSrc,
  onSelect,
}: AnimatedCategoryCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const canHover = () =>
    !prefersReduced &&
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function handleMouseMove(e: MouseEvent<HTMLButtonElement>) {
    if (!canHover() || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  function handleMouseEnter() {
    if (canHover()) setHovered(true);
  }

  function handleMouseLeave() {
    setHovered(false);
  }

  const staggerDelay = (index % 3) * 0.12;

  return (
    <motion.div
      className="ek-cat-card-wrap"
      initial={prefersReduced ? false : { opacity: 0, y: 32, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.55, delay: staggerDelay, ease: REVEAL_EASE }}
    >
      <button
        ref={cardRef}
        type="button"
        className={`ek-category-tile${hovered ? " is-hovered" : ""}`}
        onClick={onSelect}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <span className="ek-cat-glare" aria-hidden="true" />
        <span className="ek-category-art" aria-hidden="true">
          <img src={imageSrc} alt="" loading="lazy" />
          <span className="ek-cat-shine" aria-hidden="true" />
        </span>
        <span className="ek-category-copy">
          <strong>{name}</strong>
          <span className="ek-category-count">
            <svg
              className="ek-cat-count-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 9l1-5h16l1 5" />
              <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
              <path d="M9 20v-6h6v6" />
              <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
            </svg>
            <span>
              {listingCount} {listingCount === 1 ? "listing" : "listings"}
            </span>
          </span>
          <span className="ek-category-cta">
            Explore suppliers{" "}
            <span className="ek-category-cta-arrow" aria-hidden="true">
              &rarr;
            </span>
          </span>
        </span>
      </button>
    </motion.div>
  );
}

export default AnimatedCategoryCard;
