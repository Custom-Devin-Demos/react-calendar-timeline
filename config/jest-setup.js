import 'regenerator-runtime/runtime'
import { TextDecoder, TextEncoder } from 'util'

// jsdom does not expose these globals, but `jsdom` (used by some test helpers) needs them
global.TextEncoder = global.TextEncoder ?? TextEncoder
global.TextDecoder = global.TextDecoder ?? TextDecoder

// `Item.getItemProps` and `Interval.getIntervalProps` return the element `key` as part of
// their prop objects, and the library's default renderers spread them into JSX, which React 19
// warns about. Allowed here until the prop getters stop returning `key`.
const allowedWarnings = [
  'A props object containing a "key" prop is being spread into JSX'
]

const failOnConsoleOutput = message => {
  if (
    typeof message === 'string' &&
    allowedWarnings.some(warning => message.includes(warning))
  ) {
    return
  }
  // mostly related to proptypes errors
  // fail test if app code uses console.error
  throw new Error(message)
}

global.console.error = failOnConsoleOutput

global.console.warn = failOnConsoleOutput
