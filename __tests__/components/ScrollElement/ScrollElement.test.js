import React from 'react'
import {
  render,
  fireEvent,
  createEvent,
  cleanup
} from '@testing-library/react'
import { noop } from 'test-utility'
import ScrollElement from 'lib/scroll/ScrollElement'

const defaultProps = {
  width: 1000,
  height: 800,
  onZoom: noop,
  onWheelZoom: noop,
  onScroll: noop,
  traditionalZoom: false,
  scrollRef: noop
}

// jsdom does not implement `pageX`, which `ScrollElement` uses to track drags.
const fireMouseEvent = (type, element, { pageX, ...init } = {}) => {
  const event = createEvent[type](element, init)
  Object.defineProperty(event, 'pageX', { value: pageX })
  fireEvent(element, event)
}

const renderScrollElement = props => {
  const { getByTestId } = render(
    <ScrollElement {...defaultProps} {...props}>
      <div />
    </ScrollElement>
  )
  return getByTestId('scroll-element')
}

describe('ScrollElement', () => {
  afterEach(cleanup)

  describe('mouse drag', () => {
    it('scrolls left', () => {
      const onScrollMock = jest.fn()
      const scrollElement = renderScrollElement({ onScroll: onScrollMock })
      const originX = 100
      const destinationX = 200

      fireMouseEvent('mouseDown', scrollElement, { button: 0, pageX: originX })
      fireMouseEvent('mouseMove', scrollElement, { pageX: destinationX })

      expect(onScrollMock).toHaveBeenCalledWith(
        scrollElement.scrollLeft + originX - destinationX
      )
    })

    it('scrolls right', () => {
      const onScrollMock = jest.fn()
      const scrollElement = renderScrollElement({ onScroll: onScrollMock })
      const originX = 300
      const destinationX = 100

      fireMouseEvent('mouseDown', scrollElement, { button: 0, pageX: originX })
      fireMouseEvent('mouseMove', scrollElement, { pageX: destinationX })

      expect(onScrollMock).toHaveBeenCalledWith(
        scrollElement.scrollLeft + originX - destinationX
      )
    })
  })

  describe('mouse leave', () => {
    // guard against bug where dragging persisted after mouse leave
    it('cancels dragging on mouse leave', () => {
      const onScrollMock = jest.fn()
      const scrollElement = renderScrollElement({ onScroll: onScrollMock })

      fireMouseEvent('mouseDown', scrollElement, { button: 0, pageX: 100 })
      fireEvent.mouseLeave(scrollElement)
      fireMouseEvent('mouseMove', scrollElement, { pageX: 200 })

      expect(onScrollMock).not.toHaveBeenCalled()
    })
  })

  describe('scroll', () => {
    it('calls onScroll with current scrollLeft', () => {
      const onScrollMock = jest.fn()
      const scrollElement = renderScrollElement({ onScroll: onScrollMock })

      fireEvent.scroll(scrollElement)

      expect(onScrollMock).toHaveBeenCalledTimes(1)
      expect(onScrollMock).toHaveBeenCalledWith(scrollElement.scrollLeft)
    })
  })
})
