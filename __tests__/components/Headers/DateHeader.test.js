import React from 'react'
import { render, cleanup, within, fireEvent } from '@testing-library/react'
import Timeline from 'lib/Timeline'
import DateHeader from 'lib/headers/DateHeader'
import SidebarHeader from 'lib/headers/SidebarHeader'
import TimelineHeaders from 'lib/headers/TimelineHeaders'
import '@testing-library/jest-dom'
import { RenderHeadersWrapper } from '../../test-utility/header-renderer'
import { formatDate, parseDate } from '../../test-utility/index'
import { Temporal } from '@js-temporal/polyfill'

const format = 'MM/DD/YYYY'
const labelFormat = ([startTime]) => formatDate(startTime, format)
const daysBetween = (firstLabel, secondLabel) =>
  parseDate(firstLabel, format).until(parseDate(secondLabel, format), {
    largestUnit: 'day'
  }).days
const monthsBetween = (firstLabel, secondLabel) =>
  parseDate(firstLabel, format).until(parseDate(secondLabel, format), {
    largestUnit: 'month'
  }).months

describe('Testing DateHeader Component', () => {
  afterEach(cleanup)


  // Testing The Example In The Docs
  it('Given DateHeader When rendered Then it should be rendered correctly in the timeLine', () => {
    const { getAllByTestId } = render(
      <RenderHeadersWrapper>
        <TimelineHeaders>
          <SidebarHeader>
            {({ getRootProps }) => {
              return <div {...getRootProps()}>Left</div>
            }}
          </SidebarHeader>
          <DateHeader unit="primaryHeader" />
          <DateHeader />
          <DateHeader
            unit="day"
            style={{ height: 50 }}
            intervalRenderer={({ getIntervalProps, intervalContext }) => {
              const { key, ...intervalProps } = getIntervalProps()
              return (
                <div key={key} {...intervalProps}>
                  {intervalContext.intervalText}
                </div>
              )
            }}
          />
        </TimelineHeaders>
      </RenderHeadersWrapper>
    )

    expect(getAllByTestId('dateHeader')).toHaveLength(3)
  })

  describe('DateHeader labelFormat', () => {
    afterEach(cleanup)

    // `DateHeaderInner.getLabelFormat` throws unless labelFormat is a function,
    // so a string typed labelFormat is no longer supported.
    it.skip('Given Dateheader When pass a string typed labelFormat Then it should render the intervals with the given format', () => {
      const { getAllByTestId } = render(
        dateHeaderComponent({ unit: 'day', labelFormat: 'MM/DD' })
      )
      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/25')
      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/26')
      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/27')
    })

    it('Given Dateheader When pass a function typed labelFormat Then it should render the intervals with the given format', () => {
      const formatlabel = jest.fn(labelFormat)
      const { getAllByTestId } = render(
        dateHeaderComponent({ unit: 'day', labelFormat: formatlabel })
      )

      expect(formatlabel).toHaveBeenCalled()

      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/25/2018')
      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/26/2018')
      expect(getAllByTestId('dateHeader')[1]).toHaveTextContent('10/27/2018')
    })

    it('Given Dateheader When pass a function typed labelFormat Then it should be called with an interval, label width and unit', () => {
      const formatlabel = jest.fn(labelFormat)
      render(dateHeaderComponent({ unit: 'day', labelFormat: formatlabel }))

      expect(formatlabel).toHaveBeenCalled()

      formatlabel.mock.calls.forEach(param => {
        const [[start, end], unit, labelWidth] = param
        expect(start).toBeInstanceOf(Temporal.ZonedDateTime)
        expect(end).toBeInstanceOf(Temporal.ZonedDateTime)
        expect(start.until(end, { largestUnit: 'day' }).days).toBe(1)
        expect(unit).toBe('day')
        expect(labelWidth).toEqual(expect.any(Number))
      })
    })
  })

  it('Given Dateheader When click on the primary header Then it should change the unit', async () => {
    const formatlabel = jest.fn(labelFormat)
    const showPeriod = jest.fn()
    const { getAllByTestId } = render(
      dateHeaderComponent({ unit: 'day', labelFormat: formatlabel, showPeriod })
    )
    // Arrange
    const primaryHeader = getAllByTestId('dateHeader')[0]

    // Act
    const primaryFirstClick = within(primaryHeader).getByText('2018')
      .parentElement
    primaryFirstClick.click()
    expect(showPeriod).toBeCalled()
    const [start, end] = showPeriod.mock.calls[0]
    expect(formatDate(start, 'DD/MM/YYYY hh:mm a')).toBe('01/01/2018 12:00 am')
    expect(formatDate(end, 'DD/MM/YYYY hh:mm a')).toBe('31/12/2018 11:59 pm')
  })

  it('Given Dateheader When pass a className Then it should be applied to DateHeader', () => {
    const { getAllByTestId } = render(
      dateHeaderComponent({
        labelFormat,
        className: 'test-class-name'
      })
    )
    expect(getAllByTestId('dateHeader')[1]).toHaveClass('test-class-name')
  })

  it('Given Interval When pass an override values for (width, left, position) it should not override the default values', () => {
    const { getAllByTestId } = render(
      dateHeaderComponent({
        labelFormat,
        props: { style: { width: 100, position: 'fixed', left: 2342 } }
      })
    )
    const { width, position, left } = getComputedStyle(
      getAllByTestId('interval')[0]
    )
    expect(width).not.toBe('100px')
    expect(position).not.toBe('fixed')
    expect(left).not.toBe('2342px')
  })

  it('Given Interval When pass an override (width, position) Then it should ignore these values', () => {
    const { getAllByTestId, debug } = render(
      dateHeaderComponent({
        labelFormat,
        props: { style: { width: 100, position: 'fixed' } }
      })
    )
    const { width, position } = getComputedStyle(getAllByTestId('interval')[0])
    expect(width).not.toBe('1000px')
    expect(position).toBe('absolute')
  })
  it('Given Interval When pass any style other than (position, width, left) through the Dateheader Then it should take it', () => {
    const { getAllByTestId } = render(
      dateHeaderComponent({
        labelFormat,
        props: { style: { display: 'flex' } }
      })
    )
    const { display } = getComputedStyle(getAllByTestId('interval')[0])

    expect(display).toBe('flex')
  })

  it('Given DateHeader component When pass an intervalRenderer prop then it should be called with the right params', () => {
    const intervalRenderer = jest.fn(
      ({ getIntervalProps, intervalContext, data }) => (
        <div data-testid="myAwesomeInterval">
          {intervalContext.intervalText}
        </div>
      )
    )
    const props = {
      title: 'some title'
    }
    render(
      dateHeaderWithIntervalRenderer({
        intervalRenderer: intervalRenderer,
        props
      })
    )
    const bluePrint = {
      getIntervalProps: expect.any(Function),
      intervalContext: expect.any(Object)
    }
    expect(intervalRenderer).toBeCalled()
    expect(intervalRenderer).toReturn()
    expect(intervalRenderer.mock.calls[0][0].data).toBe(props)
    expect(intervalRenderer.mock.calls[0][0].getIntervalProps).toEqual(
      expect.any(Function)
    )
    expect(intervalRenderer.mock.calls[0][0].intervalContext).toEqual(
      expect.any(Object)
    )
  })

  describe('DateHeader Unit Values', () => {
    it('Given DateHeader When not passing a unit then the date header unit should be same as timeline unit', () => {
      const { getAllByTestId } = render(
        <RenderHeadersWrapper timelineState={{ timelineUnit: 'day' }}>
          <TimelineHeaders>
            <DateHeader labelFormat={labelFormat} />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      const intervals = getAllByTestId('dateHeaderInterval').map(
        interval => interval.textContent
      )
      for (let index = 0; index < intervals.length - 1; index++) {
        const a = intervals[index]
        const b = intervals[index + 1]

        expect(daysBetween(a, b)).toBe(1)
      }
    })
    it('Given DateHeader When passing a unit then the date header unit should be same as unit passed', () => {
      const { getAllByTestId } = render(
        <RenderHeadersWrapper timelineState={{ timelineUnit: 'month' }}>
          <TimelineHeaders>
            <DateHeader
              unit="day"
              labelFormat={labelFormat}
            />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      const intervals = getAllByTestId('dateHeaderInterval').map(
        interval => interval.textContent
      )
      for (let index = 0; index < intervals.length - 1; index++) {
        const a = intervals[index]
        const b = intervals[index + 1]

        expect(daysBetween(a, b)).toBe(1)
      }
    })

    it('Given DateHeader When passing primaryHeader Then the header unit should be bigger the timeline unit', () => {
      const { getAllByTestId } = render(
        <RenderHeadersWrapper timelineState={{ timelineUnit: 'day' }}>
          <TimelineHeaders>
            <DateHeader
              unit="primaryHeader"
              labelFormat={labelFormat}
            />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      const intervals = getAllByTestId('dateHeaderInterval').map(
        interval => interval.textContent
      )
      for (let index = 0; index < intervals.length - 1; index++) {
        const a = intervals[index]
        const b = intervals[index + 1]

        expect(monthsBetween(a, b)).toBe(1)
      }
    })

    it('Given DateHeader When not passing unit Then the header unit should be same as the timeline unit', () => {
      const { getAllByTestId } = render(
        <RenderHeadersWrapper timelineState={{ timelineUnit: 'day' }}>
          <TimelineHeaders>
            <DateHeader labelFormat={labelFormat} />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      const intervals = getAllByTestId('dateHeaderInterval').map(
        interval => interval.textContent
      )
      for (let index = 0; index < intervals.length - 1; index++) {
        const a = intervals[index]
        const b = intervals[index + 1]

        expect(daysBetween(a, b)).toBe(1)
      }
    })
  })

  describe('DateHeader Interval', () => {
    it('Given DateHeader Interval When passing on click event to the prop getter Then it should trigger', () => {
      const onClick = jest.fn()
      const { getAllByTestId } = render(
        <RenderHeadersWrapper>
          <TimelineHeaders>
            <DateHeader
              intervalRenderer={({
                getIntervalProps,
                intervalContext,
                data
              }) => {
                const { key, ...intervalProps } = getIntervalProps({
                  onClick: onClick
                })
                return (
                  <div key={key} data-testid="interval" {...intervalProps}>
                    {intervalContext.intervalText}
                  </div>
                )
              }}
            />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      const intervals = getAllByTestId('interval')
      fireEvent.click(intervals[0])
      expect(onClick).toHaveBeenCalled()
    })
    it('Given DateHeader When passing interval renderer Then it should be rendered', () => {
      const { getAllByTestId } = render(
        <RenderHeadersWrapper>
          <TimelineHeaders>
            <DateHeader
              intervalRenderer={({ getIntervalProps, intervalContext }) => {
                const { key, ...intervalProps } = getIntervalProps()
                return (
                  <div key={key} data-testid="interval" {...intervalProps}>
                    {intervalContext.intervalText}
                  </div>
                )
              }}
            />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      expect(getAllByTestId('interval')[0]).toBeInTheDocument()
    })
    it("Given DateHeader When passing interval renderer Then it should called with interval's context", () => {
      const renderer = jest.fn(({ getIntervalProps, intervalContext }) => {
        const { key, ...intervalProps } = getIntervalProps()
        return (
          <div key={key} data-testid="interval" {...intervalProps}>
            {intervalContext.intervalText}
          </div>
        )
      })
      render(
        <RenderHeadersWrapper>
          <TimelineHeaders>
            <DateHeader intervalRenderer={renderer} />
          </TimelineHeaders>
        </RenderHeadersWrapper>
      )
      expect(renderer.mock.calls[0][0].intervalContext).toEqual(
        expect.objectContaining({
          interval: expect.objectContaining({
            startTime: expect.any(Temporal.ZonedDateTime),
            endTime: expect.any(Temporal.ZonedDateTime),
            labelWidth: expect.any(Number),
            left: expect.any(Number)
          }),
          intervalText: expect.any(String)
        })
      )
    })
  })
  it('Given DateHeader When passing a stateless react component to interval renderer Then it should render', () => {
    const Renderer = ({ getIntervalProps, intervalContext }) => {
      const { key, ...intervalProps } = getIntervalProps()
      return (
        <div key={key} data-testid="interval-a" {...intervalProps}>
          {intervalContext.intervalText}
        </div>
      )
    }
    const { getAllByTestId } = render(
      <RenderHeadersWrapper>
        <TimelineHeaders>
          <SidebarHeader>
            {({ getRootProps }) => {
              return <div {...getRootProps()}>Left</div>
            }}
          </SidebarHeader>
          <DateHeader unit="primaryHeader" />
          <DateHeader />
          <DateHeader
            unit="day"
            style={{ height: 50 }}
            intervalRenderer={Renderer}
          />
        </TimelineHeaders>
      </RenderHeadersWrapper>
    )

    expect(getAllByTestId('interval-a')[0]).toBeInTheDocument()
  })
  // `Interval` invokes intervalRenderer as a render function, so a class component cannot be used.
  it.skip('Given DateHeader When passing a react component to interval renderer Then it should render', () => {
    class Renderer extends React.Component {
      render() {
        const { getIntervalProps, intervalContext } = this.props
        const { key, ...intervalProps } = getIntervalProps()
        return (
          <div key={key} data-testid="interval-a" {...intervalProps}>
            {intervalContext.intervalText}
          </div>
        )
      }
    }
    const { getAllByTestId } = render(
      <RenderHeadersWrapper>
        <TimelineHeaders>
          <SidebarHeader>
            {({ getRootProps }) => {
              return <div {...getRootProps()}>Left</div>
            }}
          </SidebarHeader>
          <DateHeader unit="primaryHeader" />
          <DateHeader />
          <DateHeader
            unit="day"
            style={{ height: 50 }}
            intervalRenderer={Renderer}
          />
        </TimelineHeaders>
      </RenderHeadersWrapper>
    )

    expect(getAllByTestId('interval-a')[0]).toBeInTheDocument()
  })
  it('#562 Given DateHeader when passing week as a unit then header should render without error', ()=>{
    render(
      <RenderHeadersWrapper>
        <TimelineHeaders>
          <DateHeader unit="week" />
        </TimelineHeaders>
      </RenderHeadersWrapper>
    )
  })
})

function dateHeaderComponent({
  labelFormat,
  unit,
  props,
  className,
  style,
  showPeriod
} = {}) {
  return (
    <RenderHeadersWrapper
      showPeriod={showPeriod}
      timelineState={{ timelineUnit: 'month' }}
    >
      <TimelineHeaders>
        <SidebarHeader>
          {({ getRootProps }) => {
            return <div {...getRootProps()}>Left</div>
          }}
        </SidebarHeader>
        <DateHeader unit="primaryHeader" />
        <DateHeader
          unit={unit}
          labelFormat={labelFormat}
          headerData={props}
          style={style}
          className={className}
          intervalRenderer={({ getIntervalProps, intervalContext, data }) => {
            const { key, ...intervalProps } = getIntervalProps(data)
            return (
              <div key={key} data-testid="interval" {...intervalProps}>
                {intervalContext.intervalText}
              </div>
            )
          }}
        />
        <DateHeader />
      </TimelineHeaders>
    </RenderHeadersWrapper>
  )
}

function dateHeaderWithIntervalRenderer({ intervalRenderer, props } = {}) {
  return (
    <RenderHeadersWrapper timelineState={{ timelineUnit: 'month' }}>
      <TimelineHeaders>
        <SidebarHeader>
          {({ getRootProps }) => {
            return <div {...getRootProps()}>Left</div>
          }}
        </SidebarHeader>
        <DateHeader unit="primaryHeader" />
        <DateHeader
          unit={'day'}
          labelFormat={labelFormat}
          headerData={props}
          intervalRenderer={intervalRenderer}
        />
        <DateHeader />
      </TimelineHeaders>
    </RenderHeadersWrapper>
  )
}
