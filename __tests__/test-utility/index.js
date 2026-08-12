import { JSDOM } from 'jsdom'
import { Temporal } from '@js-temporal/polyfill'

const pad = value => String(value).padStart(2, '0')

/** The library exposes dates as `Temporal.ZonedDateTime`, which has no `format` helper. */
export function formatDate(date, pattern) {
  return pattern
    .replace('YYYY', String(date.year))
    .replace('MM', pad(date.month))
    .replace('DD', pad(date.day))
    .replace('hh', pad(date.hour % 12 || 12))
    .replace('mm', pad(date.minute))
    .replace('a', date.hour < 12 ? 'am' : 'pm')
}

export function parseDate(text, pattern) {
  const [year, month, day] = ['YYYY', 'MM', 'DD'].map(token => {
    const index = pattern.indexOf(token)
    return Number(text.slice(index, index + token.length))
  })
  return Temporal.PlainDate.from({ year, month, day })
}

export function buildDom(domString) {
  return new JSDOM(`<!DOCTYPE html><body>${domString}></body>`)
}

export function sel(selectorString) {
  return `[data-testid="${selectorString}"]`
}

export function noop() {}

export function parsePxToNumbers(value) {
  return +value.replace('px', '')
}