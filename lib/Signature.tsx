import { Lettering } from "./Wordmark";
import { useState } from "react";
import { Pause, Play } from "lucide-react";
export function Signature() {
  const [paused, set] = useState(false);
  return (
    <>
      <figure aria-hidden="true">
        <svg viewBox="-50 -40 510 350" aria-label="AxisDrive">
          <defs>
            <path
              id="left"
              d="M0 178 168 1H202L260 83 225 118 183 57 68 178Z"
            />
            <path
              id="right"
              d="M222 1H287L319 46 361 1H410L329 85 400 178H343L297 115 236 178H215L199 155H113L151 112H210L224 131 276 78Z"
            />
            <linearGradient id="c" x2="95%" y2="35%">
              <stop stopColor="#ae4719" />
              <stop offset=".34" stopColor="#ee7730" />
              <stop offset=".72" stopColor="#ffab66" />
              <stop offset="1" stopColor="#c9541b" />
            </linearGradient>
            <linearGradient id="p" x2="80%" y2="70%">
              <stop stopColor="#999fa3" />
              <stop offset=".35" stopColor="#fcfaf5" />
              <stop offset=".75" stopColor="#d0d1d1" />
              <stop offset="1" stopColor="#f6f6f6" />
            </linearGradient>
            <linearGradient id="glint">
              <stop stopColor="white" stopOpacity="0" />
              <stop offset=".5" stopColor="white" stopOpacity=".33" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
            <clipPath id="la">
              <use href="#left" />
            </clipPath>
            <clipPath id="rx">
              <use href="#right" />
            </clipPath>
            <clipPath id="mask">
              <use href="#left" />
              <use href="#right" />
            </clipPath>
            <pattern
              id="tar"
              width="160"
              height="160"
              patternUnits="userSpaceOnUse"
            >
              <rect width="160" height="160" fill="#222428" />
              <image
                href="/apex/axis-grain.svg"
                width="160"
                height="160"
                opacity=".34"
              />
            </pattern>
          </defs>
          <g
            className="ax"
            stroke="#fff"
            strokeOpacity=".35"
            strokeWidth=".8"
            strokeLinejoin="round"
          >
            <g className="a">
              <use href="#left" fill="url(#c)" />
              <g className="road">
                <use href="#left" fill="url(#tar)" />
                <path
                  clipPath="url(#la)"
                  className="marks"
                  d="M24 188 186 17 241 100"
                  fill="none"
                  stroke="#fff9e6"
                  strokeWidth="3"
                  strokeOpacity=".9"
                />
              </g>
            </g>
            <g className="x">
              <use href="#right" fill="url(#p)" />
              <g className="road">
                <use href="#right" fill="url(#tar)" />
                <path
                  clipPath="url(#rx)"
                  className="marks"
                  d="M389 -3 221 159 203 134H131M370 178 244 -8"
                  fill="none"
                  stroke="#faf9ef"
                  strokeOpacity=".85"
                  strokeWidth="3"
                />
              </g>
            </g>
            <g clipPath="url(#mask)" stroke="none">
              <path
                className="shine"
                fill="url(#glint)"
                d="M0 0H120L20 185H-100Z"
              />
            </g>
          </g>
          <g className="word" color="#f8f6f1">
            <g transform="translate(-10 212) scale(.7)">
              <Lettering />
            </g>
            <clipPath id="type-mask">
              <g transform="translate(-10 212) scale(.7)">
                <Lettering />
              </g>
            </clipPath>
            <g clipPath="url(#type-mask)">
              <path
                className="shine"
                fill="url(#glint)"
                d="M0 210H120L70 280H-50Z"
              />
            </g>
          </g>
        </svg>
      </figure>
      <button
        type="button"
        className="pauseRoad"
        aria-pressed={paused}
        aria-label={paused ? "Continuă animația" : "Pauză animație"}
        onClick={() => set(!paused)}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </>
  );
}
