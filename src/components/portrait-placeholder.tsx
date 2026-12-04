export function PortraitPlaceholder() {
  return (
    <div className="portrait" aria-hidden="true">
      <svg viewBox="0 0 420 420" focusable="false" fill="none">
        <circle cx="210" cy="210" r="174" stroke="currentColor" opacity=".25" />
        <circle
          cx="210"
          cy="210"
          r="143"
          stroke="currentColor"
          strokeDasharray="2 8"
          opacity=".5"
        />
        <path
          d="M0 210h420M210 0v420M87 87l246 246M333 87 87 333"
          stroke="currentColor"
          opacity=".16"
        />
        <path
          d="M210 112l84 49v98l-84 49-84-49v-98z"
          fill="#14243D"
          stroke="currentColor"
        />
        <path
          d="M126 161l84 49 84-49M210 210v98"
          stroke="currentColor"
          opacity=".3"
        />
        <circle cx="333" cy="87" r="4" fill="var(--eng-gold)" />
        <circle cx="87" cy="333" r="4" fill="currentColor" />
      </svg>
      <span dir="ltr">BZ</span>
    </div>
  );
}
