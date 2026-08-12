import React from 'react'
import moment from 'moment'
import { render, cleanup } from '@testing-library/react'
import Timeline from 'lib/Timeline'
import { noop } from 'test-utility'

const defaultProps = {
  ...Timeline.defaultProps,
  items: [],
  groups: []
}

describe('Timeline', () => {
  afterEach(cleanup)

  describe('initialiation', () => {
    it('sets the visibleTime properties to defaultTime props', () => {
      const defaultTimeStart = moment('2018-01-01').valueOf()
      const defaultTimeEnd = moment('2018-03-01').valueOf()
      const timeline = React.createRef()

      render(
        <Timeline
          {...defaultProps}
          ref={timeline}
          defaultTimeStart={defaultTimeStart}
          defaultTimeEnd={defaultTimeEnd}
        />
      )

      expect(timeline.current.state).toMatchObject({
        visibleTimeStart: defaultTimeStart,
        visibleTimeEnd: defaultTimeEnd
      })
    })

    it('sets the visibleTime properties to visibleTime props', () => {
      const visibleTimeStart = moment('2018-01-01').valueOf()
      const visibleTimeEnd = moment('2018-03-01').valueOf()
      const timeline = React.createRef()

      render(
        <Timeline
          {...defaultProps}
          ref={timeline}
          visibleTimeStart={visibleTimeStart}
          visibleTimeEnd={visibleTimeEnd}
        />
      )

      expect(timeline.current.state).toMatchObject({
        visibleTimeStart,
        visibleTimeEnd
      })
    })

    it('throws error if neither visibleTime or defaultTime props are passed', () => {
      const props = {
        ...defaultProps,
        visibleTimeStart: undefined,
        visibleTimeEnd: undefined,
        defaultTimeStart: undefined,
        defaultTimeEnd: undefined
      }
      jest.spyOn(global.console, 'error').mockImplementation(noop)
      expect(() => render(<Timeline {...props} />)).toThrow(
        'You must provide either "defaultTimeStart" and "defaultTimeEnd" or "visibleTimeStart" and "visibleTimeEnd" to initialize the Timeline'
      )
      jest.restoreAllMocks()
    })
  })
})
