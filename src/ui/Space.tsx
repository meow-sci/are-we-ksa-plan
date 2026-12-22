import { useId } from 'react'
import type { Mission } from '../core/types'

type World = Mission['art']
const colors = {
  earth: ['#aaf4ff', '#429bea', '#173969'],
  moon: ['#f1f2ef', '#a4adc0', '#484e60'],
  mars: ['#ffd19d', '#de7145', '#802e21'],
  jupiter: ['#fff3da', '#ebb78b', '#8d5448'],
  saturn: ['#ffefb4', '#ceac70', '#89674b'],
}
const rand = (i: number) => Math.abs(Math.sin(i * 412.574 + 77) * 977) % 1

export function Planet({ world }: { world: World }) {
  const id = 'p' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [light, mid, dark] = colors[world]
  return (
    <svg className="planet" viewBox="-10 -10 120 120" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <circle cx="50" cy="50" r="49" />
        </clipPath>
        <radialGradient id={id + 'a'} cx=".25" cy=".18" r=".85">
          <stop stopColor={light} />
          <stop offset=".55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <radialGradient id={id + 'b'} cx=".2" cy=".24" r=".88">
          <stop offset=".38" stopColor="#0d142b" stopOpacity="0" />
          <stop offset=".77" stopColor="#070d20" stopOpacity=".52" />
          <stop offset="1" stopColor="#070d20" stopOpacity=".96" />
        </radialGradient>
      </defs>
      <g transform={world === 'saturn' ? 'translate(15,15) scale(.7)' : ''}>
        <g clipPath={'url(#' + id + ')'}>
          <rect width="100" height="100" fill={'url(#' + id + 'a)'} />
          {world === 'earth' ? (
            <>
              <path
                fill="#67bca6"
                d="M6 12L27 2 50 7 42 18 33 21 37 27 26 36 23 45 30 50 19 47 13 39 0 32ZM26 49l12 1 10 8 11 3-7 12-6 2-11 18 1-16-10-13ZM67 10l31 9-8 22-10-8-7 7-10-9 8-6-8-4ZM71 39l19 8-1 17-9 11-3-16-13-5Z"
              />
              <path
                fill="#ebfcff"
                opacity=".88"
                d="M0 13l25 1-12 4 21-2 27 4-22 1-13-2-6 6-17 1ZM0 46l21-6 12 3 21-12 25 1-24 3-12 7-12 3-9-2-17 9ZM32 66l18-6 13-1-14 4ZM3 75l19 1 11 6-27-3ZM59 10l12-7-34-3 6 6Z"
              />
              <path
                fill="none"
                stroke="white"
                opacity=".65"
                strokeWidth="2"
                d="M2 54q21-7 31-4t22-3M17 32q18-5 33-4M37 85q29-3 40-14"
              />
            </>
          ) : world === 'jupiter' || world === 'saturn' ? (
            <g transform="rotate(12 50 50)">
              {Array.from({ length: 19 }, (_, i) => (
                <path
                  key={i}
                  d={'M-5 ' + i * 5.5 + 'q45 ' + rand(i) * 10 + ' 110 -1'}
                  fill="none"
                  stroke={i % 3 ? light : dark}
                  strokeWidth={rand(i + 2) * 7}
                  opacity=".62"
                />
              ))}
              {world === 'jupiter' && <ellipse cx="37" cy="62" rx="13" ry="6" fill="#b95634" />}
            </g>
          ) : (
            <>
              <path
                fill={dark}
                opacity=".32"
                d="M20 17l9-4 6 3 5-2 2 6 8 6-3 11-8 1-5 6-8-2-1-10-6-3ZM51 37l12-7 9 6 4 12-9 6-4 11-15-2-6-11ZM6 31l8 7 2 10 13 2 7 8-4 7-19-2-5 6Z"
              />
              {Array.from({ length: 70 }, (_, i) => (
                <g key={i} transform={'translate(' + rand(i) * 100 + ' ' + rand(i + 72) * 100 + ')'}>
                  <circle r={rand(i + 5) ** 3 * 6 + 0.6} cy="1" fill={light} opacity=".35" />
                  <circle r={rand(i + 5) ** 3 * 6 + 0.6} fill={dark} opacity=".34" />
                </g>
              ))}
            </>
          )}
          <rect width="100" height="100" fill={'url(#' + id + 'b)'} />
          <circle cx="50" cy="50" r="49" stroke={light} opacity=".32" strokeWidth="2" fill="none" />
        </g>
        {world === 'saturn' && (
          <path
            transform="rotate(-22 50 50)"
            d="M1 39C-80 53 7 78 98 58S119 36 98 38"
            stroke="#e0c99a"
            strokeWidth="8"
            opacity=".9"
            fill="none"
          />
        )}
      </g>
    </svg>
  )
}

function Rover() {
  return (
    <g transform="translate(612 94) rotate(-7 92 70)" strokeLinejoin="round" stroke="#121c30" strokeWidth="2">
      <defs>
        <linearGradient id="metal" x2="0" y2="1">
          <stop stopColor="#f5fafc" />
          <stop offset=".42" stopColor="#bccadc" />
          <stop offset="1" stopColor="#71839e" />
        </linearGradient>
        <g id="wheel">
          <ellipse rx="17" ry="20" fill="#10182b" />
          <ellipse cx="-6" rx="15" ry="20" fill="#253044" stroke="#090f1d" strokeWidth="4" />
          <ellipse
            cx="-6"
            rx="15"
            ry="19"
            fill="none"
            stroke="#6e8295"
            strokeWidth="4"
            strokeDasharray="2 4"
          />
          <ellipse cx="-6" rx="10" ry="13" fill="#8293aa" strokeWidth="3" />
          <ellipse cx="-5" rx="6" ry="9" fill="#3a4960" />
          <ellipse cx="-7" rx="3" ry="5" fill="#ced8e3" />
        </g>
      </defs>
      <path fill="#080f1c" opacity=".8" d="M-12 102l140-8 148 13-171 12Z" />
      {[52, 108, 165].map((x) => (
        <use key={x} href="#wheel" x={x} y="80" />
      ))}
      <path fill="url(#metal)" d="M43 60L35 5h7l9 53ZM39 29h9l7 23-4 1Z" />
      <path d="M21 0l17-7 27 2 1 14-17 6-28-3Z" fill="#94a5bc" />
      <path d="M21 0l26 2 18-7-27-2Z" fill="#f8fcff" />
      <path d="M21 0l26 2v13l-26-3Z" fill="#e0e8f1" />
      <circle cx="28" cy="6" r="4" fill="#14293c" />
      <circle cx="40" cy="7" r="4" fill="#162435" />
      <path d="M53 5l8-3M52 9l8-3M89 46V9M158 37V-13" stroke="#a7b5c7" strokeWidth="3" />
      <path d="M119 40l12-23 10 20" fill="url(#metal)" />
      <g transform="translate(128 14) rotate(-28)">
        <path d="M-23 0q21 27 46 0Z" fill="url(#metal)" />
        <ellipse rx="23" ry="5" fill="#f3f7f8" />
        <path d="M0 0v-13" stroke="#b6cde9" strokeWidth="3" />
        <circle cy="-13" r="2" fill="#eee" />
      </g>
      <path d="M5 51l47-15 123 5-40 18Z" fill="#e3e8f0" />
      <path d="M5 51l130 8 40-18-1 25-42 14L7 70Z" fill="#50627e" />
      <path d="M7 52l128 7-3 20L8 70Z" fill="#df9b3e" />
      <path d="M11 53l83 5-1 18-84-6Z" fill="url(#metal)" />
      <path d="M6 50l42-14 55 2-36 15Z" fill="#edf5ff" />
      <path d="M66 54l36-16 32 1-34 17Z" fill="#e1a145" />
      <path d="M49 43l12-8h20l-13 9Z" fill="#394963" />
      <path d="M111 55l33-16 28 1-32 16Z" fill="#254876" />
      <path d="M141 61l29-13m-29 19 28-12m-28 18 27-12M16 57l9 1m-9 4 9 1m8-5 8 1m-8 4 8 1m38-5v13M52 58v13M102 61v14" />
      <path d="M13 96l42-26 25 28 23-25 42 29M56 70l49 4" fill="none" strokeWidth="10" />
      <path d="M13 96l42-26 25 28 23-25 42 29M56 70l49 4" fill="none" stroke="#aebfd3" strokeWidth="5" />
      {[12, 78, 146].map((x, i) => (
        <use key={x} href="#wheel" x={x} y={94 + i * 4} />
      ))}
    </g>
  )
}

function Ground() {
  return (
    <>
      <path
        fill="#354666"
        d="M0 153L245 117 315 142 435 115 461 120 500 107 526 123 573 135 615 118 655 134 737 150 818 101 859 123 900 109V240H0Z"
      />
      <path fill="#6e849f" d="M501 107l-18 19-57 17 73-22 8-8 27 12Zm317-6-18 19-62 30 93-32 29 5Z" />
      <path fill="#8093ac" d="M0 132l304 2 164 17 91-5 63 12 119 1 159-32v113H0Z" />
      <path fill="#556782" d="M0 139l283-7 184 22 80-2 132 17 100-3 121-22v96H0Z" />
      <path fill="#acbacc" d="M0 164l220 17 150-16 136 16 128 4 115-14 151-27v96H0Z" />
      <path fill="#7a8fac" d="M0 169l370 9 88 8 108 2 90 9 190-30 54-16v89H0Z" />
      {Array.from({ length: 260 }, (_, i) => {
        const y = rand(i) * 92
        return (
          <path
            key={i}
            d={'M' + (rand(i + 40) * 600 + 300) + ' ' + (148 + y) + 'h' + (2 + rand(i + 13) * y * 0.26)}
            stroke={i % 3 ? '#e5efff' : '#25334f'}
            opacity=".4"
            strokeWidth={0.45 + y / 90}
          />
        )
      })}
      <path fill="#354564" d="M0 183l290 6 111 2 88 14 52-2 175 18 113-23 71 3v39H0Z" />
      {Array.from({ length: 75 }, (_, i) => {
        const y = rand(i) * 82
        return (
          <g
            key={i}
            transform={
              'translate(' +
              (340 + rand(i + 66) * 560) +
              ' ' +
              (157 + y) +
              ') scale(' +
              (0.04 + (y / 90) ** 3 * rand(i + 127)) +
              ')'
            }
          >
            <path fill="#1e2b47" d="M-18 0l7-10 11-5 17 7 8 5 36 4-63 6Z" />
            <path fill="#bfcada" d="M-18 0l7-10 11-5 10 5-12 1-6 7Z" />
            <path fill="#687c99" d="M-8-2l6-7 12-1-6 3 5 9Z" />
          </g>
        )
      })}
      <Rover />
      <path fill="#121d32" d="M0 190l266 2 156 24 35-9 89 22 82 8 128-21 31 3 24-14 44-9 45-17v61H0Z" />
      <path
        fill="#7286a3"
        d="M752 217l23-8 4 2 24-8 52-7-35 5-11 9-16-2-7 6ZM368 219l88-13 35 11-25-3-31 7Z"
      />
    </>
  )
}
export function Scene({ mission: m }: { mission: Mission }) {
  const surface = !!m.equipment.wheel || !!m.equipment.tread
  return (
    <div aria-hidden="true" className={'scene ' + m.art}>
      <svg viewBox="0 0 900 240" preserveAspectRatio="xMaxYMid slice">
        {Array.from({ length: 220 }, (_, i) => (
          <circle
            key={i}
            cx={rand(i) * 900}
            cy={rand(i + 37) * 235}
            r={rand(i + 685) ** 4 * 1.25 + 0.3}
            fill="white"
            opacity={0.25 + rand(i + 4) * 0.7}
          />
        ))}
        <svg
          x={surface ? 485 : 554}
          y={surface ? 27 : 10}
          width={surface ? 77 : 295}
          height={surface ? 77 : 295}
        >
          <Planet world={surface ? 'earth' : m.art} />
        </svg>
        {surface ? (
          <Ground />
        ) : (
          <g transform="translate(704 147) rotate(-18)" stroke="#0b1628" strokeWidth="2">
            <path
              d="M-240 36Q-22-127 166 25"
              fill="none"
              stroke="white"
              strokeDasharray="4 6"
              opacity=".65"
            />
            <path fill="#b9d3e5" d="M-110-2h220v5h-220z" />
            {[-101, 30].map((x) => (
              <g key={x} transform={'translate(' + x + ' -20)'}>
                <rect width="72" height="40" fill="#315497" />
                {Array.from({ length: 6 }, (_, i) => (
                  <path key={i} d={'M' + i * 12 + ' 0v40'} stroke="#aac7ff" />
                ))}
              </g>
            ))}
            <path fill="#f6bc58" d="M-21-28h42v51h-42Z" />
            <path fill="#fff" d="M-24-32h48q-24 29-48 0Z" />
            <path stroke="white" d="M0-26v-18" />
          </g>
        )}
      </svg>
    </div>
  )
}
