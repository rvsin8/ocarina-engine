/** A small version of Deepo's lamp for the moments between scenes. */
export function Lantern() {
  return <svg className="lamp" viewBox="0 0 80 110" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 42C13 -7 67 -7 58 42M24 39H56L49 32V25H31V32ZM27 84C11 76 34 59 25 44H55C46 59 69 76 53 84Z" />
    <path d="M30 34H50M22 44H58M22 46Q15 47 15 55V78L24 90M58 46Q65 47 65 55V78L56 90M24 88H56L62 100H18ZM15 104H65" />
    <path d="M27 48L54 81M53 48L26 81" strokeWidth="1.2" />
    <path className="wick" fill="#ffda76" stroke="none" d="M41 54C45 63 51 65 48 74C46 81 33 81 32 72C31 65 39 63 41 54Z" />
    <path d="M40 72V83" stroke="#fff6cc" strokeWidth="3" />
  </svg>;
}

export function Lighting() {
  return <div className="boot" role="status"><Lantern />Lighting the lanterns…</div>;
}
