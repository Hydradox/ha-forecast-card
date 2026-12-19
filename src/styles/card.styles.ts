import { css } from "lit";

export const cardStyles = css`
  :host {
    display: block;
    container-type: inline-size; /* responsive to the card width, not the viewport */
  }
  ha-card {
    position: relative;
    overflow: hidden;
    isolation: isolate; /* the effect layer sits behind the content, inside the card */
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: var(--hfc-text);
  }
  .summary.interactive,
  .temperature.interactive {
    cursor: pointer;
  }
  .summary:focus-visible,
  .temperature:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .header .info {
    flex: 1 1 0; /* takes what the temperature leaves and shrinks (never pushes it) */
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    text-align: right;
  }
  .header .info > * {
    max-width: 100%;
  }
  /* Condition + range: only as wide as its content, so the pointer is not shown on the empty space */
  .summary {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
  }
  /* Location selector (several places): the name line as a button, the list floats over the card */
  .picker {
    position: relative;
    max-width: 100%;
    margin-right: -4px; /* the chevron lines up with the right edge of the texts below */
    display: flex;
    justify-content: flex-end;
  }
  .picker-brand {
    font-size: 12px;
    color: var(--hfc-text-secondary);
  }
  .picker-button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    min-height: 32px;
    margin: -6px 0; /* the row keeps its height; a negative side margin would shrink the container below the button */
    padding: 0 4px 0 8px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    font: inherit;
    font-size: 12px;
    color: var(--hfc-text-secondary);
    cursor: pointer;
    transition: background-color 0.25s ease-out;
  }
  .picker-button:hover {
    background: color-mix(in srgb, var(--hfc-text) 8%, transparent);
  }
  .picker-button:focus-visible,
  .picker-option:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
  .picker-button svg {
    flex: none;
  }
  .picker-name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .picker-button .chevron {
    transition: transform 0.25s ease-out;
  }
  .picker-button[aria-expanded="true"] .chevron {
    transform: rotate(180deg);
  }
  .picker-list {
    position: absolute;
    z-index: 5;
    top: 100%;
    right: 0;
    width: 300px;
    max-width: calc(100cqw - 32px);
    margin-top: 8px;
    padding: 6px 0;
    overflow: hidden auto;
    text-align: left;
    background: var(--card-background-color, var(--ha-card-background, #fff));
    border: 1px solid var(--divider-color);
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
    animation: picker-in 0.25s ease-out;
  }
  @keyframes picker-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
  /* Closing: fades out (the card unmounts the list after the same 0.25 s) */
  .picker-list.leaving {
    animation: picker-out 0.25s ease-out forwards;
    pointer-events: none;
  }
  @keyframes picker-out {
    to {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
  .picker-title {
    padding: 6px 12px 2px;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    color: var(--hfc-text-secondary);
  }
  .picker-option {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 40px;
    padding: 0 12px;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: left;
    color: var(--hfc-text);
    cursor: pointer;
  }
  .picker-option {
    transition: background-color 0.25s ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    .picker-button,
    .picker-button .chevron,
    .picker-option {
      transition: none;
    }
    .picker-list,
    .picker-list.leaving {
      animation: none;
    }
  }
  .picker-option:hover,
  .picker-option[aria-selected="true"] {
    background: color-mix(in srgb, var(--primary-color) 10%, transparent);
  }
  .picker-option svg {
    flex: none;
  }
  .picker-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 16px;
  }
  .picker-place {
    font-size: 14px;
    font-weight: 500;
  }
  .picker-condition {
    font-size: 12px;
    color: var(--hfc-text-secondary);
  }
  .picker-place,
  .picker-condition {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .picker-temperature {
    font-size: 15px;
    font-weight: 500;
  }
  .picker-option .check {
    color: var(--primary-color);
    visibility: hidden;
  }
  .picker-option[aria-selected="true"] .check {
    visibility: visible;
  }
  .condition {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .condition svg {
    flex: none;
  }
  .secondary {
    color: var(--hfc-text-secondary);
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .state {
    font-size: 16px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .temperature {
    flex: none;
    font-size: 56px;
    font-weight: 400;
    line-height: 1;
  }
  .temperature .unit {
    font-size: 20px;
    font-weight: 400;
    color: var(--hfc-text-secondary);
  }
  /* Narrow card: temperature on top, details below, so nothing overlaps */
  @container (max-width: 300px) {
    .header {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
    .header .info {
      flex: none;
      width: 100%;
      align-items: flex-start;
      text-align: left;
    }
    .temperature {
      font-size: 44px;
    }
  }
  .empty {
    color: var(--hfc-text-secondary);
    text-align: center;
    padding: 24px 0;
  }

  .sprite {
    position: absolute;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .range {
    font-size: 13px;
    color: var(--hfc-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Tabs */
  .tabs {
    position: relative;
    display: flex;
    border-bottom: 1px solid var(--hfc-divider);
  }
  .tabs button {
    flex: 1;
    min-height: 44px;
    border: 0;
    background: transparent;
    color: var(--hfc-text-secondary);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: color 0.25s;
  }
  .tabs button[aria-pressed="true"] {
    color: var(--hfc-accent-text);
  }
  /* Sliding underline: one bar that moves under the selected tab (two tabs at most). */
  .tabs::after {
    content: "";
    position: absolute;
    left: 0;
    bottom: -1px;
    width: calc(100% / var(--tabs, 2));
    height: 3px;
    background: var(--hfc-accent);
    transition: transform 0.25s ease-out;
  }
  .tabs::after {
    transform: translateX(calc(var(--tab, 0) * 100%));
  }
  @media (prefers-reduced-motion: reduce) {
    .tabs::after,
    .tabs button {
      transition: none;
    }
  }
  .tabs button:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: -2px;
  }

  /* Camera: still image refreshed every few seconds, as a tab panel or an expandable strip */
  .cam {
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 1px solid var(--hfc-divider);
    border-radius: 10px;
    overflow: hidden;
    background: color-mix(in srgb, var(--hfc-text) 8%, var(--hfc-surface));
    color: #fff;
    font: inherit;
    flex: none;
  }
  button.cam {
    cursor: pointer;
  }
  .cam:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: 2px;
  }
  .cam img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 60%;
  }
  /* The HA player keeps the video's own ratio: centre it and let the panel crop it. */
  .cam-live {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    background: #000;
    pointer-events: none; /* taps go to the button underneath */
  }
  .cam-live ha-camera-stream {
    width: 100%;
    --video-max-height: none;
  }
  .cam-panel {
    height: 180px;
  }
  .cam-strip {
    height: 64px;
    transition: height 0.28s ease;
  }
  .cam-strip[data-open] {
    height: 190px;
  }
  .cam-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--hfc-text-secondary);
    font-size: 13px;
  }
  /* Photo overlays stay light-on-dark whatever the theme. */
  .cam-shade {
    position: absolute;
    inset: auto 0 0 0;
    height: 52px;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0));
  }
  .cam-label {
    position: absolute;
    left: 10px;
    bottom: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: calc(100% - 44px);
    font-size: 12px;
    font-weight: 500;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85), 0 0 8px rgba(0, 0, 0, 0.6);
  }
  .cam-label svg {
    flex: none;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
  }
  .cam-label span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cam-hit {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
  }
  .cam-hit:focus-visible,
  .cam-chevron:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: -2px;
  }
  .cam-chevron {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: flex-end;
    justify-content: flex-end;
    padding: 0 8px 7px 0;
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
  .cam-chevron svg {
    transition: transform 0.28s ease;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
  }
  .cam-strip[data-open] .cam-chevron svg {
    transform: rotate(180deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .cam-strip,
    .cam-chevron svg {
      transition: none;
    }
  }

  /* Forecast */
  .forecast {
    position: relative;
    min-height: 180px;
    min-width: 0;
  }
  .forecast[data-sliding] {
    overflow: clip;
  }
  /* The chart being replaced, drawn over the new one while it slides out. */
  .forecast > .ghost {
    position: absolute;
    inset: 0 0 auto 0;
    pointer-events: none;
  }
  .scroller {
    overflow-x: auto;
    /* Thin scrollbar, revealed on hover or keyboard focus so it stays out of the way. */
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
    padding-bottom: 6px;
  }
  .scroller:hover,
  .scroller:focus-visible {
    scrollbar-color: var(--hfc-divider) transparent;
  }
  .scroller.scrollable {
    cursor: grab;
  }
  .scroller[data-dragging] {
    cursor: grabbing;
    user-select: none;
  }
  .scroller:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: 2px;
    border-radius: 8px;
  }
  .scroller.scrollable:not([data-end]) {
    mask-image: linear-gradient(90deg, #000 calc(100% - 32px), transparent);
  }
  /* Recorded hours scroll in from the left: fade that edge too once the chart is scrolled back. */
  .scroller[data-past]:not([data-start]) {
    mask-image: linear-gradient(90deg, transparent, #000 32px);
  }
  .scroller[data-past]:not([data-start]):not([data-end]) {
    mask-image: linear-gradient(90deg, transparent, #000 32px, #000 calc(100% - 32px), transparent);
  }
  /* Recorded columns are faded as a whole (labels, icons, lines, rain), with one mask over their width. */
  .grid.has-past {
    mask-image: linear-gradient(90deg, rgb(0 0 0 / 0.6) var(--past-width), #000 var(--past-width));
  }
  .grid {
    box-sizing: content-box;
    display: flex;
    flex-direction: column;
    position: relative;
    isolation: isolate;
    /* Neutral grey, so the highlighted column does not compete with the temperature colours. */
    --hfc-now-bg: color-mix(in srgb, var(--hfc-text) 6%, transparent);
    --hfc-now-halo: color-mix(in srgb, var(--hfc-text) 6%, var(--hfc-surface));
  }
  /* Highlights the "Now" / "Today" column: a soft grey tint behind it, so it stands out from the forecast. */
  .now-col {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: -1;
    border-radius: 10px;
    background: var(--hfc-now-bg);
    pointer-events: none;
  }
  /* Text alternative for assistive technology, visually hidden. */
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    justify-items: center;
  }
  .row.labels {
    padding-top: 4px;
    row-gap: 4px;
    font-size: 12px;
    color: var(--hfc-text-secondary);
  }
  .row.labels .current {
    font-weight: 700;
    color: var(--hfc-accent-text);
  }
  .row.icons {
    padding: 4px 0;
  }
  .row.rain {
    padding-top: 2px;
  }
  /* Columns covered by an alert: underlined label and up to two badges on the weather icon. */
  .row.labels .alerted {
    position: relative;
    font-weight: 500;
  }
  /* A short, faded dash: the badge on the icon already carries the weight. */
  .row.labels .alerted::after {
    content: "";
    position: absolute;
    bottom: -2px;
    left: calc(50% - 7px);
    width: 14px;
    height: 2px;
    border-radius: 1px;
    background: var(--level);
    opacity: 0.6;
  }
  .row.labels .alerted:not(.current, .past) {
    color: var(--hfc-text);
  }
  .alerted-icon {
    display: flex;
    position: relative;
  }
  .alert-badge {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    box-sizing: border-box;
    border: 2px solid var(--hfc-surface);
    border-radius: 50%;
    background: var(--level);
    color: var(--on);
  }
  .alert-badge.rank-0 {
    top: -5px;
    right: -7px;
  }
  .alert-badge.rank-1 {
    top: 7px;
    right: -11px;
  }
  .amount {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 30px;
    line-height: 14px;
    color: var(--hfc-rain-text);
  }
  .amount b {
    font-size: 13px;
    font-weight: 500;
  }
  .amount small {
    font-size: 11px;
  }
  .row.rain > span:empty {
    height: 30px;
  }
  svg text {
    font-family: inherit;
    text-anchor: middle;
    fill: var(--hfc-text);
    font-size: 14px;
    font-weight: 500;
  }
  svg text.label-min {
    fill: var(--hfc-text-secondary);
    font-size: 13px;
    font-weight: 400;
  }
  svg .bar {
    fill: var(--hfc-rain-bar);
  }
  /* The halo keeps values readable where they cross the sun line or the temperature line. */
  svg text.label,
  svg text.label-min {
    paint-order: stroke;
    stroke: var(--hfc-surface);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  /* In the highlighted column the halo matches the tint behind it. */
  svg text.now {
    stroke: var(--hfc-now-halo);
  }
  svg .sun-line {
    stroke: var(--hfc-sun-line);
    stroke-width: 1.5;
    stroke-dasharray: 2 3;
    stroke-linecap: round;
    opacity: 0.6;
  }
  svg .sun-line.sunset {
    stroke: var(--hfc-sunset-line);
  }
  svg .sun-label text {
    fill: var(--hfc-sun-text);
    font-size: 11px;
    text-anchor: start;
  }
  svg .sun-label.sunset text {
    fill: var(--hfc-sunset-text);
  }
  svg .baseline {
    stroke: var(--hfc-divider);
    stroke-width: 1;
  }
  svg .line,
  svg .line-min {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  svg .line {
    stroke-width: 2.5;
  }
  svg .line-min {
    stroke: var(--hfc-text-secondary);
    stroke-width: 2;
    stroke-dasharray: 4 4;
  }
  svg .dot {
    fill: var(--hfc-surface);
    stroke-width: 2.5;
  }
  svg .dot-min {
    fill: var(--hfc-surface);
    stroke: var(--hfc-text-secondary);
    stroke-width: 2;
  }

  /* Alerts */
  .alerts {
    min-width: 0;
    cursor: default; /* the card itself may be clickable; alerts are not part of that action */
    /* Tall lists scroll inside the card instead of stretching it; pinned alerts scroll with the rest. */
    max-height: var(--hfc-alerts-max-height, 300px);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--hfc-divider) transparent;
  }
  .alerts:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: -2px;
    border-radius: 8px;
  }
  .alerts-pinned,
  .alerts-more {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .alerts-more {
    padding-top: 8px;
  }
  /* Slide open/closed: animating grid rows 0fr → 1fr gives a smooth height from "auto". */
  .collapse {
    display: grid;
    grid-template-rows: 0fr;
    visibility: hidden;
    transition:
      grid-template-rows 0.25s ease,
      visibility 0s 0.25s;
  }
  .collapse[data-open] {
    grid-template-rows: 1fr;
    visibility: visible;
    transition-delay: 0s;
  }
  .collapse-inner {
    min-height: 0;
    overflow: hidden;
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  .collapse[data-open] > .collapse-inner {
    opacity: 1;
  }
  .alert {
    display: flex;
    gap: 12px;
    flex: none;
    padding: 10px 8px 10px 12px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--level) 14%, var(--hfc-surface));
    border: 1px solid color-mix(in srgb, var(--level) 60%, transparent);
  }
  .alert.expandable {
    cursor: pointer;
  }
  .alert.expandable:hover {
    background: color-mix(in srgb, var(--level) 22%, var(--hfc-surface));
  }
  .alert-icon {
    width: 36px;
    height: 36px;
    flex: none;
    border-radius: 50%;
    background: var(--level);
    color: var(--on);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .alert-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-self: center;
  }
  .alert-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    font-size: 14px;
    font-weight: 500;
  }
  .alert-chip {
    padding: 1px 8px;
    border-radius: 10px;
    background: var(--level);
    color: var(--on);
    font-size: 11px;
    font-weight: 500;
  }
  .alert-meta {
    font-size: 12px;
    color: var(--hfc-text-secondary);
  }
  .alert-text {
    display: block;
    padding-top: 2px;
    font-size: 13px;
    line-height: 18px;
    overflow-wrap: anywhere;
  }
  .alert-toggle {
    flex: none;
    align-self: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0 8px;
    border: 0;
    border-radius: 22px;
    background: transparent;
    color: var(--hfc-text);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }
  .alert-toggle:focus-visible {
    outline: 2px solid var(--hfc-accent);
    outline-offset: -2px;
  }
  .alert-toggle .chevron {
    transition: transform 0.15s;
  }
  .alert-toggle.open .chevron {
    transform: rotate(180deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .alert-toggle .chevron,
    .collapse,
    .collapse-inner {
      transition: none;
    }
  }

  /* Humidity / wind / UV strip */
  .attributes {
    display: grid;
    grid-template-columns: var(--columns);
  }
  .metric {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 0 10px;
    border-left: 1px solid var(--hfc-divider);
  }
  .metric.interactive {
    cursor: pointer;
  }
  .metric:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  .metric:first-child {
    padding-left: 0;
    border-left: 0;
  }
  .metric:last-child {
    padding-right: 0;
  }
  .metric .level {
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    color: color-mix(in srgb, var(--level) 70%, var(--hfc-text));
  }
  .metric .value {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    color: color-mix(in srgb, var(--level) 70%, var(--hfc-text));
  }
  .metric .value .wind-arrow {
    margin-block: -2px; /* taller than the text: keeps the scale bars of the three metrics level */
    display: flex;
    flex: none;
    color: var(--hfc-text);
  }
  .metric .value .direction {
    color: var(--hfc-text);
  }
  .metric .value .text {
    color: var(--hfc-text);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .metric-icon {
    flex: none;
  }
  .scale {
    display: flex;
    gap: 2px;
  }
  .scale span {
    flex: 1;
    height: 5px;
    border-radius: 2px;
    opacity: 0.3;
  }
  .scale span.on {
    opacity: 1;
  }
  @container (max-width: 320px) {
    .attributes {
      grid-template-columns: 1fr;
      row-gap: 12px;
    }
    .metric,
    .metric:first-child,
    .metric:last-child {
      padding: 0;
      border-left: 0;
    }
  }
`;
