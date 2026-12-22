// AxisDrive 05. Share the outlines between the navigation and the animated lockup.
export function Lettering() {
  return (
    <g transform="translate(19 1) skewX(-12)" fillRule="evenodd">
      <g fill="currentColor">
        <path d="M0 88 39 0H66L102 88H80L72 69H30L21 88ZM37 54H66L52 17Z" />
        <path d="M99 88 149 23H171L121 88ZM100 23H122L134 40 122 55ZM136 69 148 54 173 88H150Z" />
        <path d="M179 0h19v14h-19zM179 23h19v65h-19z" />
        <path d="M263 24V38Q251 35 238 35Q225 35 225 41C225 50 267 44 267 67Q267 90 234 90Q218 90 207 86V71Q221 76 235 76Q248 76 248 70C248 60 206 67 206 43Q206 21 239 21Q254 21 263 24Z" />
      </g>
      <g fill="var(--drive-ink,#ef802e)">
        <path d="M277 0H312C344 0 360 15 360 43S343 88 312 88H277ZM297 16V72H312C331 72 340 61 340 44S331 16 312 16Z" />
        <path d="M369 23H387V33Q396 20 413 22V39Q388 36 388 57V88H369Z" />
        <path d="M421 0h19v14h-19zM421 23h19v65h-19z" />
        <path d="M447 23H468L487 71 506 23H526L497 88H475Z" />
        <path d="M592 61H545Q547 76 568 76Q579 76 590 71V85Q577 90 563 90Q526 90 526 56C526 35 540 21 562 21Q597 21 592 61ZM545 49H575Q575 35 561 35Q548 35 545 49Z" />
      </g>
    </g>
  );
}
export function Wordmark() {
  return (
    <svg
      viewBox="0 0 614 93"
      className="axisType"
      role="img"
      aria-label="AxisDrive"
    >
      <Lettering />
    </svg>
  );
}
